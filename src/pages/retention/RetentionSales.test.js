import React from 'react';
import { render, screen, within, act } from '@testing-library/react';
import axios from 'axios';
import RetentionSales from './RetentionSales';

jest.mock('axios', () => { const api = { get: jest.fn(), post: jest.fn() }; return { ...api, create: () => api }; });

test('shows voided sales but excludes cancelled sales', async () => {
  sessionStorage.clear();
  sessionStorage.setItem('user', JSON.stringify({ fullName: 'Muskan Panwar', role: 'Retention Agent' }));
  let finishShipments;
  axios.post.mockImplementation(() => new Promise((resolve) => { finishShipments = resolve; }));
  axios.get.mockResolvedValue({ data: { items: [
    { _id: 'one', orderId: 'MA166016', date: '2026-11-06', name: 'Customer One', productsOrdered: [{ title: 'Full-Body Health Checkup' }], amountPaid: 1853, orderStatusTags: ['Voided'], verificationStatus: 'verified', verificationMessage: 'Created through the LMS Shopify order flow.' },
    { _id: 'two', orderId: 'MA2', date: '2026-11-07', name: 'Customer Two', amountPaid: 500, orderStatusTags: ['Cancelled'], remarks: 'Created through 7-day order link', verificationStatus: 'pending' },
    { _id: 'three', orderId: 'MA3', date: '2026-11-08', name: 'Customer Three', productsOrdered: ['Karela Jamun Fizz'], amountPaid: 465, verificationStatus: 'verified' },
  ], hasMore: false, nextCursor: null, limit: 50 } });
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA166016');
  const rows = screen.getAllByRole('row');
  const voided = rows.find((row) => within(row).queryByDisplayValue('MA166016'));
  const cancelled = rows.find((row) => within(row).queryByDisplayValue('MA2'));
  expect(within(voided).getByText('Voided')).toBeTruthy();
  expect(within(voided).getByDisplayValue('1853')).toBeTruthy();
  expect(cancelled).toBeUndefined();
  expect(screen.getByRole('checkbox', { name: 'Test included for Customer One' }).checked).toBe(true);
  expect(screen.getByRole('checkbox', { name: 'Test included for Customer Three' }).checked).toBe(false);
  expect(screen.queryByText('Created through the LMS Shopify order flow.')).toBeNull();
  expect(axios.get).toHaveBeenCalledWith('/api/retention-sales/page', expect.objectContaining({
    params: { limit: 50, shipmentMode: 'local', orderCreatedBy: 'Muskan Panwar' },
    timeout: 12000,
  }));
  // Sales must be usable while the ShipTrack request is still pending.
  expect(screen.queryByText('Please wait...')).toBeNull();
  expect(axios.post).toHaveBeenCalledWith('/api/retention-sales/shipment-status',
    { orderIds: ['MA166016', 'MA3'] }, expect.objectContaining({ timeout: 10000 }));
  await act(async () => finishShipments({ data: { statuses: { MA166016: 'Delivered' } } }));
  expect(within(voided).getByText('Delivered')).toBeTruthy();
});
