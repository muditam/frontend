import { useCallback, useEffect, useRef, useState } from 'react';

// The server owns one shared job. A tab only requests work and polls its small status.
export default function useZoomLiveSync(api, reload) {
  const [sync, setSync] = useState(null);
  const [syncError, setSyncError] = useState('');
  const [phase, setPhase] = useState('requesting');
  const [appliedSync, setAppliedSync] = useState(null);
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const stateRef = useRef(null);
  const requestRef = useRef(null);
  const successRef = useRef('');
  const needsApplyRef = useRef(false);

  const read = useCallback(async (request = false) => {
    if (requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    if (request) {
      setPhase('requesting');
      setSyncError('');
    }
    try {
      const options = { signal: controller.signal, timeout: 15000 };
      const { data } = request
        ? await api.post('/api/zoom/calls/manager/sync-now', {}, options)
        : await api.get('/api/zoom/calls/manager/sync-status', options);
      if (controller.signal.aborted) return;
      if (!data?.sync?.status) throw new Error('Zoom sync returned an invalid status.');
      const current = data.sync;
      stateRef.current = current;
      setSync(current);
      setSyncError(current.error || '');
      if (['queued', 'running'].includes(current.status)) {
        setPhase('syncing');
        return;
      }
      if (current.status === 'failed') {
        setPhase('error');
        setSyncError(current.error || 'Zoom sync failed. Showing previously saved figures.');
        return;
      }
      if (current.status === 'complete' && current.lastSuccessAt &&
          (request || needsApplyRef.current || current.lastSuccessAt !== successRef.current)) {
        needsApplyRef.current = true;
        setPhase('applying');
        const applied = await reloadRef.current({ forceRefresh: true, silent: true });
        if (controller.signal.aborted) return;
        // A filter change can abort the refresh. Retry instead of acknowledging
        // a successful sync while the displayed numbers are still old.
        if (applied === false) return;
        successRef.current = current.lastSuccessAt;
        needsApplyRef.current = false;
        setAppliedSync({ completedAt: current.lastSuccessAt, through: current.lastSyncedThrough || null });
        setPhase('ready');
      } else {
        setPhase(successRef.current ? 'ready' : 'idle');
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setPhase('error');
        setSyncError(error?.response?.data?.message || 'Latest Zoom figures could not be loaded. Showing previously saved figures; retrying automatically.');
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
    }
  }, [api]);

  useEffect(() => {
    read(true);
    const poll = setInterval(() => {
      if (document.hidden) return;
      const current = stateRef.current;
      const awaitingFigures = current?.status === 'complete' &&
        (needsApplyRef.current || current.lastSuccessAt !== successRef.current);
      if (['queued', 'running'].includes(current?.status) || awaitingFigures) read();
    }, 5000);
    // Backend coalescing and cooldown apply across all viewers and dynos.
    const refresh = setInterval(() => {
      if (!document.hidden && !['queued', 'running'].includes(stateRef.current?.status)) read(true);
    }, 60000);
    const onVisible = () => {
      if (document.hidden) return;
      read(!['queued', 'running'].includes(stateRef.current?.status));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(poll);
      clearInterval(refresh);
      document.removeEventListener('visibilitychange', onVisible);
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [read]);

  return { sync, syncError, appliedSync, phase,
    syncing: ['requesting', 'syncing', 'applying'].includes(phase), requestSync: () => read(true) };
}
