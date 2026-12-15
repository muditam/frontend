import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import RetentionData from './Retention';

let mockFilterType = 'Followup Today';
jest.mock('react-router-dom', () => ({ useParams: () => ({ filterType: mockFilterType }) }));
jest.mock('axios', () => ({ get: jest.fn() }));
const lead = (name = 'Customer') => ({ _id: name, name, contactNumber: '9999999999', retentionStatus: 'Active' });
const page = (items, total = items.length) => ({ data: { items, total, counts: {} } });
beforeEach(() => {
  jest.resetAllMocks();
  mockFilterType = 'Followup Today';
  sessionStorage.setItem('user', JSON.stringify({ fullName: 'Expert', email: 'expert@example.test' }));
});

test.each([
  ['No Followup Set', 'notset'], ['Followup Missed', 'missed'], ['Followup Today', 'today'],
  ['Followup Tomorrow', 'tomorrow'], ['Followup Later', 'later'],
])('%s renders paginated items and uses the server follow-up rules', async (label, category) => {
  mockFilterType = label;
  axios.get.mockResolvedValue(page([lead()]));
  render(<RetentionData />);
  expect(await screen.findByText('Customer')).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/api/leads/retentions'), expect.objectContaining({
    withCredentials: true, timeout: 20000,
    params: { fullName: 'Expert', email: 'expert@example.test', page: 1, limit: 10, retentionStatus: 'Active', followupCategory: category },
  }));
});

test('server pagination requests the next page and does not slice that page a second time', async () => {
  axios.get.mockResolvedValueOnce(page([lead('First')], 21)).mockResolvedValueOnce(page([lead('Second page')], 21));
  render(<RetentionData />);
  await screen.findByText('First');
  expect(screen.getByText('1–10 of 21')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  expect(await screen.findByText('Second page')).toBeTruthy();
  expect(axios.get.mock.calls[1][1].params.page).toBe(2);
  expect(screen.queryByText('First')).toBeNull();
});

test('a shrinking result set returns to the last valid server page', async () => {
  axios.get.mockResolvedValueOnce(page([lead('First')], 21))
    .mockResolvedValueOnce(page([], 5)).mockResolvedValueOnce(page([lead('Remaining')], 5));
  render(<RetentionData />);
  await screen.findByText('First');
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  expect(await screen.findByText('Remaining')).toBeTruthy();
  expect(axios.get.mock.calls.map(([, options]) => options.params.page)).toEqual([1, 2, 1]);
  expect(screen.getByText('1–5 of 5')).toBeTruthy();
});

test.each([new Error('Network failure'), { response: { data: { message: 'Retention leads are busy. Please retry.' } } }])(
  'failed requests stop loading and can be retried', async error => {
    axios.get.mockRejectedValueOnce(error).mockResolvedValueOnce(page([lead('Recovered')]));
    render(<RetentionData />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Recovered')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  }
);

test('malformed responses display a retryable error instead of hanging or reporting an empty queue', async () => {
  axios.get.mockResolvedValue({ data: { counts: {} } });
  render(<RetentionData />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.queryByText('No leads data available')).toBeNull();
});

test('changing cards cancels the old request and ignores its late response', async () => {
  let resolveOld;
  axios.get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce(page([lead('Tomorrow customer')]));
  const view = render(<RetentionData />);
  const oldSignal = axios.get.mock.calls[0][1].signal;
  mockFilterType = 'Followup Tomorrow';
  view.rerender(<RetentionData />);
  expect(await screen.findByText('Tomorrow customer')).toBeTruthy();
  expect(oldSignal.aborted).toBe(true);
  await act(async () => resolveOld(page([lead('Old customer')])));
  expect(screen.queryByText('Old customer')).toBeNull();
  expect(axios.get.mock.calls[1][1].params.page).toBe(1);
});

test('unmount cancels the in-flight request', () => {
  axios.get.mockImplementation(() => new Promise(() => {}));
  const view = render(<RetentionData />);
  const signal = axios.get.mock.calls[0][1].signal;
  view.unmount();
  expect(signal.aborted).toBe(true);
});

test('missing session shows sign-in without making a request', async () => {
  sessionStorage.setItem('user', '{invalid json');
  render(<RetentionData />);
  expect(await screen.findByRole('link', { name: 'Sign in' })).toBeTruthy();
  expect(axios.get).not.toHaveBeenCalled();
});

test('sales drill-down still uses its array response without fetching retention leads', async () => {
  mockFilterType = 'Sales Done';
  axios.get.mockResolvedValue({ data: [{ ...lead('Sale customer'), orderCreatedBy: 'Expert' }] });
  render(<RetentionData />);
  expect(await screen.findByText('Sale customer')).toBeTruthy();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
  expect(axios.get.mock.calls[0][0]).toContain('/api/retention-sales');
});

test('sales drill-down displays voided and refunded tags beside the matching order IDs', async () => {
  mockFilterType = 'Sales Done';
  axios.get.mockResolvedValue({ data: [
    { ...lead('Voided sale'), orderCreatedBy: 'Expert', orderId: 'MA900001', orderStatusTags: ['Voided'] },
    { ...lead('Refunded sale'), orderCreatedBy: 'Expert', orderId: 'MA900002', orderStatusTags: ['Refunded'] },
  ] });
  render(<RetentionData />);
  expect(await screen.findByText('MA900001')).toBeTruthy();
  expect(screen.getByText('Voided').closest('td').textContent).toContain('MA900001');
  expect(screen.getByText('Refunded').closest('td').textContent).toContain('MA900002');
});
