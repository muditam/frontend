import React from 'react';
import { render, screen, within, act, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import RedcliffeTeamBookingsPage from './RedcliffeTeamBookingsPage';

jest.mock('axios', () => {
  const api = { get: jest.fn() };
  return { ...api, create: () => api, isCancel: error => error?.code === "ERR_CANCELED" };
});

beforeEach(() => jest.resetAllMocks());
const pending = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; };
const pageResult = (orderId, hasMore = false) => ({data:{items:[{orderId,products:['Blood Test'],amount:100}],agents:[],hasMore,nextCursor:hasMore?'cursor-2':null}});

test('unknown booking amounts display a dash while genuine zero and paise remain visible', async () => {
  const cases = [
    [null, '—'], [undefined, '—'], ['', '—'], ['   ', '—'], ['invalid', '—'],
    [false, '—'], [[], '—'], [Infinity, '—'], [0, '₹0'], ['0', '₹0'], [940.5, '₹940.5'],
  ];
  axios.get.mockResolvedValue({ data: {
    items: cases.map(([amount], index) => ({ _id: String(index), source: 'Retention Sales',
      orderId: `AMOUNT${index}`, customerName: `Customer ${index}`, products: ['Blood Test'], amount })),
    agents: [], hasMore: false,
  } });
  render(<RedcliffeTeamBookingsPage />);
  await screen.findByText('AMOUNT0');
  cases.forEach(([, expected], index) => {
    const row = screen.getByText(`AMOUNT${index}`).closest('tr');
    expect(within(row).getAllByRole('cell').at(-1).textContent).toBe(expected);
  });
});

test.each(['success','failure'])('ignores reordered %s from a cancelled StrictMode request', async outcome => {
  const old=pending(),current=pending();
  axios.get.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
  render(<React.StrictMode><RedcliffeTeamBookingsPage /></React.StrictMode>);
  await waitFor(()=>expect(axios.get).toHaveBeenCalledTimes(2));
  expect(axios.get.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async()=>current.resolve(pageResult('LATEST')));
  await screen.findByText('LATEST');
  await act(async()=>outcome==='success' ? old.resolve(pageResult('STALE')) : old.reject(new Error('Old request failed')));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText('STALE')).toBeNull();
  expect(screen.getByText('LATEST')).toBeTruthy();
});

test('permission failure is shown, retry recovers and page/filter requests use the correct cursor', async () => {
  axios.get.mockRejectedValueOnce({response:{status:403,data:{message:'Permission denied'}}})
    .mockResolvedValueOnce(pageResult('FIRST',true))
    .mockResolvedValueOnce(pageResult('SECOND'))
    .mockResolvedValueOnce(pageResult('FILTERED'));
  render(<RedcliffeTeamBookingsPage />);
  await screen.findByText('Permission denied');
  expect(screen.getByRole('button',{name:'Next'}).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Retry'}));
  await screen.findByText('FIRST');
  fireEvent.click(screen.getByRole('button',{name:'Next'}));
  await screen.findByText('SECOND');
  expect(axios.get.mock.calls[2][1].params.cursor).toBe('cursor-2');
  fireEvent.change(screen.getByLabelText('Search order, customer or phone'),{target:{value:'MA123'}});
  fireEvent.click(screen.getByRole('button',{name:'Apply filters'}));
  await screen.findByText('FILTERED');
  expect(axios.get.mock.calls[3][1].params).toEqual({limit:50,search:'MA123'});
  expect(screen.getByText('Page 1')).toBeTruthy();
  expect(screen.getByRole('button',{name:'Previous'}).disabled).toBe(true);
});

test('page loading hides old rows, prevents repeat navigation and aborts on unmount', async () => {
  const next=pending();
  axios.get.mockResolvedValueOnce(pageResult('FIRST',true)).mockReturnValueOnce(next.promise);
  const view=render(<RedcliffeTeamBookingsPage />);
  await screen.findByText('FIRST');
  fireEvent.click(screen.getByRole('button',{name:'Next'}));
  expect(screen.queryByText('FIRST')).toBeNull();
  expect(screen.getByRole('button',{name:'Next'}).disabled).toBe(true);
  expect(screen.getByRole('button',{name:'Refresh'}).disabled).toBe(true);
  view.unmount();
  expect(axios.get.mock.calls[1][1].signal.aborted).toBe(true);
  await act(async()=>next.resolve(pageResult('LATE')));
});
