import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import CustomerRecordings from './CustomerRecordings';
jest.mock('axios');
const lead = { _id: 'one', name: 'Customer One', contactNumber: '9876543210' };
beforeEach(() => jest.clearAllMocks());

test('loads only when opened and requests the selected customer', async () => {
  axios.get.mockResolvedValue({ data: { items: [], hasMore: false } });
  render(<CustomerRecordings lead={lead} />);
  expect(axios.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByText(/No Zoom recordings/);
  expect(axios.get.mock.calls[0][1].params).toEqual({ phone: lead.contactNumber, altPhone: undefined, page: 1 });
});

test('also searches the alternate number', async () => {
  axios.get.mockResolvedValue({ data: { items: [], hasMore: false } });
  render(<CustomerRecordings lead={{ ...lead, alternativeNumber: '9123456780' }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByText(/No Zoom recordings/);
  expect(axios.get.mock.calls[0][1].params).toEqual({ phone: lead.contactNumber, altPhone: '9123456780', page: 1 });
});

test('hides the icon entirely when the lead has no phone at all', () => {
  render(<CustomerRecordings lead={{ _id: 'two', name: 'No Phone Customer' }} />);
  expect(screen.queryByRole('button', { name: 'Customer recordings' })).toBeNull();
  expect(axios.get).not.toHaveBeenCalled();
});

test('shows a plain, non-retryable message instead of the backend validation error', async () => {
  axios.get.mockRejectedValue({ response: { status: 400, data: { message: 'A valid customer phone and page are required.' } } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByText('No valid phone number on this lead.');
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
});

test('shows a retryable error instead of pretending no recordings exist', async () => {
  axios.get.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ data: { items: [], hasMore: false } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByText('Could not load recordings. Please retry.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText(/No Zoom recordings/);
  expect(axios.get).toHaveBeenCalledTimes(2);
});

test('aborts on close and ignores a late response after reopening', async () => {
  let resolveOld;
  axios.get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce({ data: { items: [], hasMore: false } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  const signal = axios.get.mock.calls[0][1].signal;
  fireEvent.click(screen.getByRole('button', { name: 'Close recordings' }));
  await waitFor(() => expect(signal.aborted).toBe(true));
  fireEvent.click(await screen.findByRole('button', { name: 'Customer recordings' }));
  await screen.findByText(/No Zoom recordings/);
  await act(async () => resolveOld({ data: { items: [{ _id: 'old', duration: 10 }], hasMore: false } }));
  expect(screen.queryByRole('button', { name: 'Play recording' })).toBeNull();
});

test('shows a plain "Date unavailable" without a stray IST suffix when a call has no start time', async () => {
  axios.get.mockResolvedValue({ data: { items: [{ _id: 'call-one', duration: 10, direction: 'outbound' }], hasMore: false } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByText('Date unavailable');
});

test('audio is loaded only after the playback probe succeeds, and pagination removes it', async () => {
  axios.get.mockResolvedValueOnce({ data: { items: [{ _id: 'call-one', startTime: '2026-12-07T04:30:00Z', duration: 61, direction: 'outbound' }], hasMore: true } })
    .mockResolvedValueOnce({ data: {} }) // playback probe succeeds
    .mockResolvedValueOnce({ data: { items: [], hasMore: false } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByRole('button', { name: 'Play recording' });
  expect(screen.queryByLabelText(/^Call recording /)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Play recording' }));
  await waitFor(() => expect(screen.queryByLabelText(/^Call recording /)).not.toBeNull());
  expect(screen.queryByLabelText(/^Call recording /).getAttribute('src')).toContain('/call-one/audio');
  expect(axios.get.mock.calls[1][1].headers.Range).toBe('bytes=0-1');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText(/No Zoom recordings/);
  expect(screen.queryByLabelText(/^Call recording /)).toBeNull();
  expect(axios.get.mock.calls[2][1].params.page).toBe(2);
});

test('shows the real "no recording" message and no Retry when Zoom confirms none exists', async () => {
  axios.get.mockResolvedValueOnce({ data: { items: [{ _id: 'call-one', startTime: '2026-12-07T04:30:00Z', duration: 61, direction: 'outbound' }], hasMore: false } })
    .mockRejectedValueOnce({ response: { status: 404, data: { message: 'This call has no recording.' } } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Play recording' }));
  await screen.findByText('This call has no recording.');
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
});

test('Retry on a transient playback failure actually retries, not just shows Play again', async () => {
  axios.get.mockResolvedValueOnce({ data: { items: [{ _id: 'call-one', startTime: '2026-12-07T04:30:00Z', duration: 61, direction: 'outbound' }], hasMore: false } })
    .mockRejectedValueOnce({ response: { status: 503, data: { message: 'Zoom recordings could not be loaded. Please retry.' } } })
    .mockResolvedValueOnce({ data: {} });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Play recording' }));
  await screen.findByText('Zoom recordings could not be loaded. Please retry.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.queryByLabelText(/^Call recording /)).not.toBeNull());
  expect(axios.get).toHaveBeenCalledTimes(3);
});
