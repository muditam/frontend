import { useEffect, useRef, useState } from 'react';

/** Refresh saved call facts without overwriting fields touched in this editing session. */
export default function useLiveCallForm({ api, customerId, section, onData }) {
  const callback = useRef(onData); callback.current = onData;
  const edited = useRef(new Set()), saves = useRef(Promise.resolve());
  const [provenance, setProvenance] = useState({});
  const [saveError, setSaveError] = useState('');
  useEffect(() => {
    edited.current = new Set(); setProvenance({}); setSaveError('');
    if (!customerId) return undefined;
    let live = true, loading = false;
    const load = async () => {
      if (!live || loading || document.hidden) return;
      loading = true;
      try {
        const result = await api.get('/api/consultation-details', { params: { customerId } });
        if (!live) return;
        const doc = result.data?.[0]; if (!doc) return;
        const safe = Object.fromEntries(Object.entries(doc[section] || {}).filter(([field]) => !edited.current.has(field)));
        callback.current(safe);
        setProvenance(Object.fromEntries(Object.entries(doc.formAutofill?.fields || {}).filter(([field]) => field.startsWith(section + '_'))));
      } catch (error) { /* Existing saved form stays visible during a refresh failure. */ }
      finally { loading = false; }
    };
    load(); const timer = setInterval(load, 30000);
    window.addEventListener('focus', load);
    return () => { live = false; clearInterval(timer); window.removeEventListener('focus', load); };
  }, [api, customerId, section]);

  const markEdited = field => edited.current.add(field);
  const save = partial => {
    if (!customerId) return Promise.resolve();
    Object.keys(partial).forEach(markEdited);
    const payload = { customerId, [section]: partial };
    const perform = async () => {
      for (let attempt = 0; ; attempt++) {
        try { const result = await api.post('/api/consultation-details', payload); setSaveError(''); return result; }
        catch (error) {
          if (error.response?.status === 409 && attempt < 2) { await new Promise(resolve => setTimeout(resolve, 1000)); continue; }
          setSaveError('Changes could not be saved. Please try again.'); throw error;
        }
      }
    };
    saves.current = saves.current.catch(() => {}).then(perform);
    return saves.current;
  };
  const visibleProvenance = Object.fromEntries(Object.entries(provenance).filter(([key, value]) => !edited.current.has(value.field?.split('.')[1] || key.slice(section.length + 1))));
  return { provenance: visibleProvenance, saveError, save, markEdited };
}
