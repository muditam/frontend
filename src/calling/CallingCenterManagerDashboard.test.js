import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import axios from 'axios';
import Dashboard from './CallingCenterManagerDashboard';
jest.mock('axios', () => ({ create: jest.fn(() => ({ get: jest.fn(), post: jest.fn() })) }));
const api = axios.create.mock.results[0].value;
const payload = (total = 3) => ({ total, perAgent: [], filterOptions: { agents: [
  { id: 'a', name: 'Agent A', teamLeaderIds: ['tl'] }, { id: 'b', name: 'Agent B', teamLeaderIds: [] },
], teamLeaders: [{ id: 'tl', name: 'Leader One' }] } });
beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: payload() });
  api.post.mockReset().mockResolvedValue({ data: { sync: { status: 'idle' } } });
  global.EventSource = jest.fn(function(url) { this.url = url; this.close = jest.fn(); this.addEventListener = jest.fn(); });
});
test('team and agent filters scope both HTTP and live requests and limit agent options', async () => {
  render(<Dashboard />);
  await screen.findByRole('option', { name: 'Leader One' });
  fireEvent.change(screen.getByLabelText('Team Leader'), { target: { value: 'tl' } });
  await waitFor(() => expect(api.get.mock.calls.at(-1)[1].params.teamLeaderId).toBe('tl'));
  expect(screen.queryByRole('option', { name: 'Agent B' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Agent'), { target: { value: 'a' } });
  await waitFor(() => expect(api.get.mock.calls.at(-1)[1].params.agentId).toBe('a'));
  await waitFor(() => expect(global.EventSource.mock.calls.at(-1)[0]).toContain('agentId=a'));
  expect(global.EventSource.mock.calls.at(-1)[0]).toContain('teamLeaderId=tl');
});
test('late response for previous selection cannot replace new filter results', async () => {
  render(<Dashboard />);
  await screen.findByRole('option', { name: 'Leader One' });
  let resolveOld;
  api.get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  fireEvent.change(screen.getByLabelText('Agent'), { target: { value: 'a' } });
  api.get.mockResolvedValue({ data: payload(17) });
  fireEvent.change(screen.getByLabelText('Agent'), { target: { value: 'b' } });
  await screen.findByText('17');
  await act(async () => resolveOld({ data: payload(999) }));
  expect(screen.queryByText('999')).toBeNull();
  expect(screen.getByText('17')).toBeTruthy();
});

test('data scope defaults to sales and switching to other teams resets agent and leader', async () => {
  render(<Dashboard />);
  await screen.findByRole('option', { name: 'Leader One' });
  expect(api.get.mock.calls[0][1].params.dataScope).toBe('sales');
  fireEvent.change(screen.getByLabelText('Team Leader'), { target: { value: 'tl' } });
  await waitFor(() => expect(api.get.mock.calls.at(-1)[1].params.teamLeaderId).toBe('tl'));
  fireEvent.change(screen.getByLabelText('Agent'), { target: { value: 'a' } });
  await waitFor(() => expect(api.get.mock.calls.at(-1)[1].params.agentId).toBe('a'));
  fireEvent.change(screen.getByLabelText('Data scope'), { target: { value: 'other' } });
  await waitFor(() => expect(api.get.mock.calls.at(-1)[1].params).toEqual(expect.objectContaining({ dataScope: 'other', agentId: '', teamLeaderId: '' })));
  await waitFor(() => expect(global.EventSource.mock.calls.at(-1)[0]).toContain('dataScope=other'));
});

test('older live snapshot cannot overwrite the current overview', async () => {
  api.get.mockResolvedValue({ data: { ...payload(17), generatedAt: '2026-12-10T10:00:00.000Z' } });
  render(<Dashboard />);
  await screen.findByText('17');
  await waitFor(() => expect(global.EventSource.mock.instances.length).toBe(1));
  const source = global.EventSource.mock.instances[0];
  const listener = source.addEventListener.mock.calls.find(([name]) => name === 'manager_overview_update')[1];
  act(() => listener({ data: JSON.stringify({ ...payload(999), generatedAt: '2026-12-10T09:59:00.000Z' }) }));
  expect(screen.queryByText('999')).toBeNull();
  expect(screen.getByText('17')).toBeTruthy();
});


test('Refresh queues Zoom sync and bypasses the stored overview cache', async () => {
  render(<Dashboard />);
  await screen.findByRole('option', { name: 'Leader One' });
  const before = api.post.mock.calls.length;
  api.post.mockResolvedValue({ data: { sync: { status: 'complete', lastSuccessAt: '2026-12-15T12:00:00Z' } } });
  fireEvent.click(screen.getByRole('button', { name: /^Refresh/ }));
  await waitFor(() => expect(api.post.mock.calls.length).toBe(before + 1));
  expect(api.post.mock.calls.at(-1)[0]).toBe('/api/zoom/calls/manager/sync-now');
  expect(api.get.mock.calls.at(-1)[1].params.refresh).toBe('1');
});

test('failed refresh keeps the last valid metrics visible', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  api.get.mockResolvedValue({ data: payload(77) });
  render(<Dashboard />);
  await screen.findByText('77');
  api.get.mockRejectedValueOnce(new Error('Temporary failure'));
  api.post.mockResolvedValue({ data: { sync: { status: 'complete', lastSuccessAt: '2026-12-15T12:00:00Z' } } });
  fireEvent.click(screen.getByRole('button', { name: /^Refresh/ }));
  await screen.findByText(/Temporary failure/);
  expect(screen.getByText('77')).toBeTruthy();
  log.mockRestore();
});


test('opening does not display placeholder zeros as real metrics', async () => {
  let resolveOverview;
  api.get.mockImplementationOnce(() => new Promise(resolve => { resolveOverview = resolve; }));
  api.post.mockResolvedValue({ data: { sync: { status: 'queued' } } });
  render(<Dashboard />);
  expect(screen.queryByText('Total Calls')).toBeNull();
  expect(screen.getByText('Loading saved call data…')).toBeTruthy();
  await act(async () => resolveOverview({ data: payload(32) }));
  expect(screen.getByText('32')).toBeTruthy();
  expect(screen.getByText(/Any displayed figures are previously saved data/)).toBeTruthy();
  expect(screen.queryByText('Dashboard updated from Zoom.')).toBeNull();
});


test('keeps simplified cards and derives minutes and hours from talk duration', async () => {
  api.get.mockResolvedValue({ data: { ...payload(), totalDuration: 372 * 60 } });
  render(<Dashboard />);
  await screen.findByText('372m / 6h12m');
  for (const label of ['Avg Wait Time', 'Voicemail Y/N', 'Recorded Y/N']) {
    expect(screen.queryByText(label)).toBeNull();
  }
});

test('agent table formats hours and shows first/last call times in IST, including dates for multi-day ranges', async () => {
  const perAgent = [59, 60, 80, 120, 0].map((minutes, i) => ({
    agentId: String(i), agentName: `Duration Agent ${i}`, duration: minutes * 60,
    calls: minutes ? 2 : 0, answered: 0, missed: minutes ? 2 : 0,
    firstCallAt: minutes ? '2026-12-22T04:30:00.000Z' : null,
    lastCallAt: minutes ? '2026-12-23T12:45:00.000Z' : null,
  }));
  api.get.mockResolvedValue({ data: { ...payload(), perAgent } });
  render(<Dashboard />);
  await screen.findByText('Duration Agent 0');
  expect(screen.getByRole('columnheader', { name: 'First call' })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Last call' })).toBeTruthy();
  for (const [i, expected] of ['59.0 min', '1hr', '1h20m', '2hr', '0.0 min'].entries()) {
    const row = screen.getByRole('row', { name: new RegExp(`Duration Agent ${i} `) });
    expect(within(row).getByText(expected)).toBeTruthy();
  }
  const getCells = i => within(screen.getByRole('row', { name: new RegExp(`Duration Agent ${i} `) })).getAllByRole('cell');
  expect(getCells(0)[9].textContent).toMatch(/10:00 am/i);
  expect(getCells(0)[10].textContent).toMatch(/06:15 pm/i);
  expect(getCells(4)[9].textContent).toBe('—');
  expect(getCells(4)[10].textContent).toBe('—');
  fireEvent.change(screen.getByLabelText('Date range preset'), { target: { value: 'this_month' } });
  await screen.findByText('Duration Agent 0');
  expect(getCells(0)[9].textContent).toContain('22 Dec 2026');
  expect(getCells(0)[10].textContent).toContain('23 Dec 2026');
});

test('incoming call table shows zero picked calls and clears rows for an empty filtered result', async () => {
  api.get.mockResolvedValue({ data: { ...payload(), topIncomingCalls: [
    { phone: '9876543210', calls: 3, picked: 0, missed: 3 },
    { phone: '9876543211', calls: 2, picked: 2, missed: 0 },
  ] } });
  render(<Dashboard />);
  const table = await screen.findByRole('table', { name: 'Top Incoming Call' });
  const cells = within(within(table).getByRole('row', { name: /9876543210/ })).getAllByRole('cell');
  expect(cells.map(cell => cell.textContent)).toEqual(['9876543210', '3', '0', '3']);
  api.get.mockResolvedValue({ data: { ...payload(), topIncomingCalls: [] } });
  fireEvent.change(screen.getByLabelText('Agent'), { target: { value: 'a' } });
  await screen.findByText('No incoming calls found for the selected filters.');
  expect(screen.queryByText('9876543210')).toBeNull();
  expect(screen.queryByText('9876543211')).toBeNull();
});
