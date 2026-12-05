import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import AllProducts from './all-products';

jest.mock('axios');
jest.mock('../utils/apiCache', () => ({
  clearCachedData: jest.fn(),
  getCachedData: (_key, load) => load(),
}));

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

beforeEach(() => {
  jest.clearAllMocks();
  axios.get.mockResolvedValue({ data: {
    total: 1,
    data: [{ variantId: 1, title: 'Test Product', sku: 'TEST-1', price: 500, month: '1 Month', cohort: 'Yes', soldCount: 2 }],
  } });
});

test('failed duration save keeps the persisted value visible and offers a working retry', async () => {
  const firstSave = deferred();
  axios.post.mockImplementationOnce(() => firstSave.promise).mockResolvedValueOnce({ data: { modified: 1 } });
  render(<AllProducts />);

  const duration = await screen.findByRole('combobox', { name: 'Duration for Test Product' });
  expect(duration).toHaveTextContent('1 Month');
  fireEvent.mouseDown(duration);
  fireEvent.click(await screen.findByRole('option', { name: '6 Month' }));

  expect(duration).toHaveTextContent('1 Month');
  expect(duration).toHaveAttribute('aria-disabled', 'true');
  await act(async () => firstSave.reject({ response: { data: { message: 'Database save failed' } } }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Database save failed');
  expect(duration).toHaveTextContent('1 Month');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

  await waitFor(() => expect(duration).toHaveTextContent('6 Month'));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(axios.post).toHaveBeenCalledTimes(2);
});
