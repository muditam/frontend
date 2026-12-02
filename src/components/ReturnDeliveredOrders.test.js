import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import ReturnDeliveredOrders from './ReturnDeliveredOrders';

jest.mock('axios', () => { const client = { get: jest.fn() }; return { ...client, create: () => client, isCancel: () => false }; });
const row = (source, id = 'MA1') => ({ order_id: id, shipment_status: 'RTO', shipmentStatusSource: source });
beforeEach(() => {
  jest.clearAllMocks();
  window.matchMedia = jest.fn().mockImplementation(query => ({ matches: false, media: query, addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  sessionStorage.setItem('user', JSON.stringify({ fullName: 'Test Agent' }));
});

test.each([
  ['shiptrack', [row('shiptrack')], 'ShipTrack data'],
  ['hybrid', [row('historical_lms')], 'Historical LMS data'],
  ['hybrid', [row('historical_lms'), row('shiptrack', 'MA2')], 'Hybrid shipment data'],
])('renders accurate provenance for %s response', async (source, data, label) => {
  axios.get.mockResolvedValue({ data: { source, data, total: data.length } });
  render(<ReturnDeliveredOrders />);
  expect(await screen.findByText(label)).toBeTruthy();
  expect(screen.queryByText('Live ShipTrack data')).toBeNull();
  expect(screen.queryAllByText(/Historical LMS data ·/).length).toBe(data.filter(r => r.shipmentStatusSource === 'historical_lms').length);
});

test.each(['{broken-json', null, 'null', '[]', '"user"', '{}', '{"fullName":42}'])('recovers from invalid session %s without making requests', value => {
  sessionStorage.removeItem('user');
  if (value !== null) sessionStorage.setItem('user', value);
  render(<ReturnDeliveredOrders />);
  expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
  expect(sessionStorage.getItem('user')).toBeNull();
  expect(axios.get).not.toHaveBeenCalled();
});

test('expired server session offers login and clears stored identity', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  axios.get.mockRejectedValue({ response: { status: 401 } });
  render(<ReturnDeliveredOrders />);
  expect(await screen.findByRole('link', { name: 'Sign in' })).toBeTruthy();
  expect(sessionStorage.getItem('user')).toBeNull();
  log.mockRestore();
});

test('refresh clears provenance while loading and handles failure then retry', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  axios.get.mockResolvedValueOnce({ data: { source: 'shiptrack', data: [row('shiptrack')], total: 1 } });
  render(<ReturnDeliveredOrders />);
  await screen.findByText('ShipTrack data');
  let reject;
  axios.get.mockImplementationOnce(() => new Promise((resolve, fail) => { reject = fail; }));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(screen.getByText('Checking shipment data')).toBeTruthy();
  expect(axios.get.mock.calls[1][1].params.refresh).toBe(1);
  reject(new Error('unavailable'));
  await screen.findByText('Shipment data unavailable');
  expect(screen.queryByText('ShipTrack data')).toBeNull();
  axios.get.mockResolvedValueOnce({ data: { source: 'shiptrack', data: [], total: 0 } });
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('No RTO orders found');
  await waitFor(() => expect(screen.queryByText('Shipment data unavailable')).toBeNull());
  log.mockRestore();
});
