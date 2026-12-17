import { renderHook, act } from '@testing-library/react';
import useZoomLiveSync from './useZoomLiveSync';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('polling reloads metrics when background sync completes even without SSE', async () => {
  const api = {
    post: jest.fn().mockResolvedValue({ data: { sync: { status: 'queued' } } }),
    get: jest.fn().mockResolvedValue({ data: { sync: { status: 'complete', lastSuccessAt: '2026-12-15T12:00:00Z' } } }),
  };
  const reload = jest.fn().mockResolvedValue();
  const { result, unmount } = renderHook(() => useZoomLiveSync(api, reload));
  await act(async () => {});
  expect(result.current.syncing).toBe(true);
  await act(async () => jest.advanceTimersByTime(5000));
  expect(reload).toHaveBeenCalledWith({ forceRefresh: true, silent: true });
  expect(result.current.syncing).toBe(false);
  const reads = api.get.mock.calls.length;
  unmount();
  await act(async () => jest.advanceTimersByTime(60000));
  expect(api.get).toHaveBeenCalledTimes(reads);
  expect(jest.getTimerCount()).toBe(0);
});

test('concurrent clicks share a request and abandoned responses cannot update the hook', async () => {
  let finish;
  const api = { post: jest.fn(() => new Promise(resolve => { finish = resolve; })), get: jest.fn() };
  const reload = jest.fn().mockResolvedValue();
  const { result, unmount } = renderHook(() => useZoomLiveSync(api, reload));
  await act(async () => { result.current.requestSync(); result.current.requestSync(); });
  expect(api.post).toHaveBeenCalledTimes(1);
  const signal = api.post.mock.calls[0][2].signal;
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => finish({ data: { sync: { status: 'complete', lastSuccessAt: '2026-12-15T12:00:00Z' } } }));
  expect(reload).not.toHaveBeenCalled();
});

test('rate-limit/error status stays visible without inventing successful sync time', async () => {
  const api = { post: jest.fn().mockResolvedValue({ data: { sync: { status: 'failed', error: 'Zoom sync failed' } } }), get: jest.fn() };
  const reload = jest.fn().mockResolvedValue();
  const { result } = renderHook(() => useZoomLiveSync(api, reload));
  await act(async () => {});
  expect(result.current.syncError).toBe('Zoom sync failed');
  expect(result.current.syncing).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});


test('a completed job is not labelled applied until its figures finish loading', async () => {
  let finish;
  const api = { post: jest.fn().mockResolvedValue({ data: { sync: { status: 'complete', lastSuccessAt: '2026-12-15T12:00:00Z', lastSyncedThrough: '2026-12-15T11:55:00Z' } } }), get: jest.fn() };
  const reload = jest.fn(() => new Promise(resolve => { finish = resolve; }));
  const { result } = renderHook(() => useZoomLiveSync(api, reload));
  await act(async () => {});
  expect(result.current.phase).toBe('applying');
  expect(result.current.appliedSync).toBeNull();
  await act(async () => finish(true));
  expect(result.current.phase).toBe('ready');
  expect(result.current.appliedSync.through).toBe('2026-12-15T11:55:00Z');
});

test.each(['rejected', 'aborted'])('a %s figures reload is retried without launching another Zoom job', async kind => {
  const completed = { data: { sync: { status: 'complete', lastSuccessAt: '2026-12-15T12:00:00Z' } } };
  const api = { post: jest.fn().mockResolvedValue(completed), get: jest.fn().mockResolvedValue(completed) };
  const reload = jest.fn().mockResolvedValue(true);
  if (kind === 'rejected') reload.mockRejectedValueOnce(new Error('Overview failed'));
  else reload.mockResolvedValueOnce(false);
  const { result } = renderHook(() => useZoomLiveSync(api, reload));
  await act(async () => {});
  expect(result.current.appliedSync).toBeNull();
  expect(result.current.phase).not.toBe('ready');
  await act(async () => jest.advanceTimersByTime(5000));
  expect(reload).toHaveBeenCalledTimes(2);
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(result.current.phase).toBe('ready');
});

test('returning to the tab requests fresh data and removes its listener on unmount', async () => {
  const api = { post: jest.fn().mockResolvedValue({ data: { sync: { status: 'idle' } } }), get: jest.fn() };
  const reload = jest.fn().mockResolvedValue(true);
  const { unmount } = renderHook(() => useZoomLiveSync(api, reload));
  await act(async () => {});
  await act(async () => document.dispatchEvent(new Event('visibilitychange')));
  expect(api.post).toHaveBeenCalledTimes(2);
  unmount();
  await act(async () => document.dispatchEvent(new Event('visibilitychange')));
  expect(api.post).toHaveBeenCalledTimes(2);
});
