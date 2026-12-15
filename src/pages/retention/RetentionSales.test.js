import React from 'react';
import { render, screen, within, act, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import RetentionSales from './RetentionSales';

jest.mock('axios', () => { const api = { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }; return { ...api, create: () => api }; });

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.setItem('user', JSON.stringify({ fullName: 'Agent', role: 'Retention Agent' }));
  axios.post.mockResolvedValue({ data: { statuses: {} } });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(window, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const saleRow = (id) => ({ _id: id, orderId: id, name: `Customer ${id}`, amountPaid: 100, productsOrdered: [] });
const pageResult = (id, hasMore = false) => ({ data: { items: [saleRow(id)], hasMore, nextCursor: hasMore ? 'cursor-2' : null } });
const pending = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; };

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

test('uses Master Data pagination controls and resets the cursor when page size changes', async () => {
  jest.clearAllMocks();
  sessionStorage.setItem('user', JSON.stringify({ fullName: 'Agent', role: 'Retention Agent' }));
  axios.post.mockResolvedValue({ data: { statuses: {} } });
  const sale = { _id: 'test', orderId: 'MA900', name: 'Test', amountPaid: 100,
    verificationStatus: 'order_not_found', verificationMessage: 'Order ID was not found in the Shopify order index.' };
  axios.get.mockResolvedValueOnce({ data: { items: [sale], hasMore: true, nextCursor: 'next-page' } })
    .mockResolvedValueOnce({ data: { items: [sale], hasMore: false } })
    .mockResolvedValueOnce({ data: { items: [sale], hasMore: false } });
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA900');
  expect(screen.queryByText('Order ID was not found in the Shopify order index.')).toBeNull();
  expect(screen.getByText('Order not found')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  await screen.findByText('Page 2 · 1 sales');
  expect(axios.get.mock.calls[1][1].params.cursor).toBe('next-page');
  expect(screen.getByRole('button', { name: 'Go to next page' }).disabled).toBe(true);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Rows per page:' }));
  fireEvent.click(screen.getByRole('option', { name: '30' }));
  await screen.findByText('Page 1 · 1 sales');
  await waitFor(() => expect(axios.get.mock.calls[2][1].params.limit).toBe(30));
  expect(axios.get.mock.calls[2][1].params.cursor).toBeUndefined();
  expect(screen.getByRole('button', { name: 'Go to previous page' }).disabled).toBe(true);
});

test('preserves an edited unsaved draft through next/previous pages and a page-size change', async () => {
  axios.get.mockResolvedValueOnce(pageResult('MA1', true)).mockResolvedValueOnce(pageResult('MA2'))
    .mockResolvedValueOnce(pageResult('MA1',true)).mockResolvedValueOnce(pageResult('MA3'));
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA1');
  fireEvent.click(screen.getByRole('button',{name:'Add New Sale'}));
  const draft=screen.getAllByRole('row')[1];
  fireEvent.change(draft.querySelectorAll('input')[1],{target:{value:'Unsaved Customer'}});
  fireEvent.change(within(draft).getByPlaceholderText('Add Order ID'),{target:{value:'DRAFT123'}});
  fireEvent.click(screen.getByRole('button',{name:'Go to next page'}));
  await screen.findByDisplayValue('MA2');
  expect(screen.getByDisplayValue('Unsaved Customer')).toBeTruthy();
  expect(screen.getByDisplayValue('DRAFT123')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Go to previous page'}));
  await screen.findByDisplayValue('MA1');
  expect(screen.getByDisplayValue('DRAFT123')).toBeTruthy();
  fireEvent.mouseDown(screen.getByRole('combobox',{name:'Rows per page:'}));
  fireEvent.click(screen.getByRole('option',{name:'10'}));
  await screen.findByDisplayValue('MA3');
  expect(screen.getByDisplayValue('DRAFT123')).toBeTruthy();
  expect(axios.post.mock.calls.some(([url])=>url==='/api/retention-sales')).toBe(false);
});

test.each(['success','failure'])('ignores an older sales %s when filters change during loading', async outcome => {
  const old=pending(), current=pending();
  axios.get.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
  render(<RetentionSales />);
  fireEvent.click(screen.getByRole('button',{name:'Filter'}));
  fireEvent.change(screen.getByLabelText('Name'),{target:{value:'Latest'}});
  fireEvent.click(screen.getByRole('button',{name:'Apply Filters'}));
  await waitFor(()=>expect(axios.get).toHaveBeenCalledTimes(2));
  expect(axios.get.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async()=>current.resolve(pageResult('NEW')));
  await screen.findByDisplayValue('NEW');
  await act(async()=>outcome==='success' ? old.resolve(pageResult('OLD')) : old.reject(new Error('Old request failed')));
  expect(window.alert).not.toHaveBeenCalled();
  expect(screen.queryByDisplayValue('OLD')).toBeNull();
  expect(screen.getByDisplayValue('NEW')).toBeTruthy();
});

test('ignores shipment results from a previous page and shows current shipment failure without removing sales', async () => {
  const old=pending(), current=pending();
  axios.get.mockResolvedValueOnce(pageResult('MA1',true)).mockResolvedValueOnce(pageResult('MA2'));
  axios.post.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA1');
  fireEvent.click(screen.getByRole('button',{name:'Go to next page'}));
  await screen.findByDisplayValue('MA2');
  expect(axios.post.mock.calls[0][2].signal.aborted).toBe(true);
  await act(async()=>current.reject(new Error('ShipTrack unavailable')));
  expect(await screen.findByRole('alert')).toHaveTextContent('Shipment status could not be refreshed');
  expect(screen.getByDisplayValue('MA2')).toBeTruthy();
  await act(async()=>old.resolve({data:{statuses:{MA2:'Delivered'}}}));
  expect(screen.queryByText('Delivered')).toBeNull();
  expect(screen.getByRole('alert')).toBeTruthy();
});

test('saved sales require confirmation; failed deletion remains visible and can be retried', async () => {
  axios.get.mockResolvedValue(pageResult('MA1'));
  axios.delete.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({data:{}});
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA1');
  fireEvent.click(await screen.findByRole('button',{name:'Delete sale MA1'}));
  expect(axios.delete).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Cancel'}));
  expect(axios.delete).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button',{name:'Delete sale MA1'}));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Delete',exact:true}));
  await screen.findByText('Could not delete this sale. Please try again.');
  expect(screen.getByDisplayValue('MA1')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button',{name:'Delete sale MA1'}));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Delete',exact:true}));
  await waitFor(()=>expect(screen.queryByDisplayValue('MA1')).toBeNull());
  expect(axios.delete).toHaveBeenCalledTimes(2);
});

test('deleting an unsaved draft performs no API deletion', async () => {
  axios.get.mockResolvedValue(pageResult('MA1'));
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA1');
  fireEvent.click(screen.getByRole('button',{name:'Add New Sale'}));
  fireEvent.click(screen.getByRole('button',{name:'Delete sale draft'}));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(axios.delete).not.toHaveBeenCalled();
  expect(screen.getAllByPlaceholderText('Add Order ID')).toHaveLength(1);
});

test('failed next page preserves current rows and page, and duplicate/ownership save errors stay visible', async () => {
  axios.get.mockResolvedValueOnce(pageResult('MA1',true)).mockRejectedValueOnce(new Error('Unavailable'));
  render(<RetentionSales />);
  await screen.findByDisplayValue('MA1');
  fireEvent.click(screen.getByRole('button',{name:'Go to next page'}));
  await waitFor(()=>expect(window.alert).toHaveBeenCalled());
  expect(screen.getByDisplayValue('MA1')).toBeTruthy();
  expect(screen.getByText('Page 1 · 1 sales')).toBeTruthy();
  fireEvent.change(screen.getByDisplayValue('MA1'),{target:{value:'MAOTHER'}});
  axios.put.mockRejectedValueOnce({response:{data:{code:'ORDER_ID_EXISTS'}}});
  fireEvent.click(screen.getByRole('button',{name:'Save'}));
  await screen.findByText('Order ID already exists.');
  axios.put.mockRejectedValueOnce({response:{status:403,data:{code:'CUSTOMER_NOT_ASSIGNED',message:'Customer is not assigned to you.'}}});
  fireEvent.click(screen.getByRole('button',{name:'Save'}));
  await screen.findByText('Customer is not assigned to you.');
  expect(screen.getByDisplayValue('MAOTHER')).toBeTruthy();
});
