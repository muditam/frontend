import React from 'react';
import { act, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RefundDashboardPage from './RefundDashboardPage';
import PermissionRoute from '../components/PermissionRoute';

jest.mock('axios', () => {
  const api = { get: jest.fn() };
  return { ...api, create: () => api, isCancel: error => error?.code === 'ERR_CANCELED' };
});
const row = { id: 'shop:1', orderName: '#MA123', refundId: '123', customerName: 'Test Customer', amount: 500.25,
  status: 'processed', createdAt: '2026-12-21T00:00:00Z', updatedAt: '2026-12-21T01:00:00Z', paymentId: 'pay_123', attempts: 1 };
const result = (items = [row], nextCursor = null) => ({ data: { items, nextCursor, total: 1, summary: {
  processed: { count: 1, amount: 500.25, unknownAmounts: 0 }, queued: { count: 0 }, pending: { count: 0 }, failed: { count: 0 }, review_required: { count: 0 },
} } });
const pending = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { resolve, reject, promise }; };
beforeEach(() => { jest.clearAllMocks(); sessionStorage.clear(); });

test('renders saved refunds, amounts and an accessible detail dialog without payout actions', async () => {
  axios.get.mockResolvedValue(result());
  render(<RefundDashboardPage />);
  await screen.findByText('#MA123');
  expect(screen.getByText('Total refunds: 1')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'View refund 123' }));
  const dialog = screen.getByRole('dialog', { name: 'Refund details' });
  expect(within(dialog).getByText('pay_123')).toBeTruthy();
  expect(within(dialog).getByText('₹500.25')).toBeTruthy();
  expect(within(dialog).getAllByRole('button').map(button => button.textContent)).toEqual(['Close']);
});

test('shows the server-authorized personal scope for agent refunds', async () => {
  const response = result();
  response.data.scope = 'own';
  axios.get.mockResolvedValue(response);
  render(<RefundDashboardPage />);
  await screen.findByText('My refunds');
  expect(screen.queryByText('All refunds')).toBeNull();
  expect(axios.get.mock.calls[0][1].params.agentName).toBeUndefined();
});

test('does not turn missing amounts into zero and explains empty results', async () => {
  axios.get.mockResolvedValue(result([{ ...row, amount: null }]));
  render(<RefundDashboardPage />);
  await screen.findByText('#MA123');
  expect(within(screen.getByRole('row', { name: /#MA123/ })).getAllByRole('cell')[3].textContent).toBe('—');
  axios.get.mockResolvedValue({ data: { items: [], total: 0, summary: {}, nextCursor: null } });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByText('No refunds found for these filters.');
  expect(screen.getByText('Total refunds: 0')).toBeTruthy();
});

test('failed refresh removes misleading totals and supports retry', async () => {
  axios.get.mockResolvedValueOnce(result()).mockRejectedValueOnce({ response: { status: 503, data: { message: 'Please retry.' } } }).mockResolvedValueOnce(result());
  render(<RefundDashboardPage />);
  await screen.findByText('#MA123');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByRole('alert');
  expect(screen.queryByText('#MA123')).toBeNull();
  expect(screen.getByText('Total refunds: —')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('#MA123');
  expect(screen.queryByRole('alert')).toBeNull();
});

test.each(['success', 'failure'])('ignores stale StrictMode %s and cancels the obsolete request', async outcome => {
  const old = pending(), latest = pending();
  axios.get.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
  render(<React.StrictMode><RefundDashboardPage /></React.StrictMode>);
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
  expect(axios.get.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => latest.resolve(result()));
  await screen.findByText('#MA123');
  await act(async () => outcome === 'success' ? old.resolve(result([{ ...row, orderName: 'STALE' }])) : old.reject(new Error('Old failure')));
  expect(screen.queryByText('STALE')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('#MA123')).toBeTruthy();
});

test('paginates using server cursors and resets pagination when a search is submitted with Enter', async () => {
  axios.get.mockResolvedValueOnce(result([row], 'page2')).mockResolvedValueOnce(result([{ ...row, orderName: '#MA124' }])).mockResolvedValueOnce(result());
  render(<RefundDashboardPage />);
  await screen.findByText('#MA123');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('#MA124');
  expect(axios.get.mock.calls[1][1].params.cursor).toBe('page2');
  const search = screen.getByRole('textbox', { name: 'Order / payment / refund ID' });
  fireEvent.change(search, { target: { value: 'MA123' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Refund filters' }));
  await screen.findByText('#MA123');
  expect(axios.get.mock.calls[2][1].params.search).toBe('MA123');
  expect(axios.get.mock.calls[2][1].params.cursor).toBeUndefined();
  expect(screen.getByText('Page 1')).toBeTruthy();
});

test.each([
  ['Super Admin', undefined, false], ['Manager', false, false], ['Sales Agent', 'true', false], ['Retention Agent', true, true],
])('requires an explicit boolean permission for %s (%s)', (role, permission, allowed) => {
  sessionStorage.setItem('user', JSON.stringify({ role, permissions: { menubar: { refundDashboard: permission } } }));
  render(<MemoryRouter initialEntries={['/refunds']}><Routes>
    <Route path="/refunds" element={<PermissionRoute permissionKey="refundDashboard"><div>Allowed refunds</div></PermissionRoute>} />
    <Route path="/403" element={<div>Denied refunds</div>} />
  </Routes></MemoryRouter>);
  expect(screen.getByText(allowed ? 'Allowed refunds' : 'Denied refunds')).toBeTruthy();
});
