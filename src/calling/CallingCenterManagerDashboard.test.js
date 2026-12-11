import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import axios from 'axios';
import Dashboard from './CallingCenterManagerDashboard';
jest.mock('axios', () => ({ create: jest.fn(() => ({ get: jest.fn() })) }));
const api = axios.create.mock.results[0].value;
const payload = (total = 3) => ({ total, perAgent: [], filterOptions: { agents: [
  { id: 'a', name: 'Agent A', teamLeaderIds: ['tl'] }, { id: 'b', name: 'Agent B', teamLeaderIds: [] },
], teamLeaders: [{ id: 'tl', name: 'Leader One' }] } });
beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: payload() });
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
