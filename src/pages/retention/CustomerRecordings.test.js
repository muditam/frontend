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
  expect(axios.get.mock.calls[0][1].params).toEqual({ phone: lead.contactNumber, page: 1 });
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

test('audio is loaded only after Play and pagination removes the previous audio', async () => {
  axios.get.mockResolvedValueOnce({ data: { items: [{ _id: 'call-one', startTime: '2026-12-07T04:30:00Z', duration: 61, direction: 'outbound' }], hasMore: true } })
    .mockResolvedValueOnce({ data: { items: [], hasMore: false } });
  render(<CustomerRecordings lead={lead} />);
  fireEvent.click(screen.getByRole('button', { name: 'Customer recordings' }));
  await screen.findByRole('button', { name: 'Play recording' });
  expect(screen.queryByLabelText(/^Call recording /)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Play recording' }));
  expect(screen.queryByLabelText(/^Call recording /).getAttribute('src')).toContain('/call-one/audio');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText(/No Zoom recordings/);
  expect(screen.queryByLabelText(/^Call recording /)).toBeNull();
  expect(axios.get.mock.calls[1][1].params.page).toBe(2);
});
