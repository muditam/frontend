import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import RetentionOverviewCombined from './RetentionOverviewCombined';

jest.mock('../../utils/apiCache', () => ({
  clearCachedData: jest.fn(), getCachedData: (_key, load) => load(),
}));

test('API total includes the 118 categorised customers plus 5 visible No Cohort customers', async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true, headers: { get: () => 'application/json' },
    text: async () => JSON.stringify({
      combined: { totalActiveCustomers: 123, supply20PlusDays: 118, noCohortProducts: 5 }, experts: [],
    }),
  });
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);
  try {
    render(<RetentionOverviewCombined />);
    const noCohort = await screen.findByRole('button', { name: 'No cohort products: 5' });
    expect(screen.getByText(/Total Active: 123/)).toBeTruthy();
    expect(screen.getByText(/20\+ Days: 118/)).toBeTruthy();
    fireEvent.click(noCohort);
    expect(open).toHaveBeenCalledWith('/retention/overview-combined/details/noCohortProducts', '_blank', 'noopener,noreferrer');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  } finally {
    global.fetch = originalFetch;
    open.mockRestore();
  }
});

test('keeps the last verified overview when a refresh fails', async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true, headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({
        combined: { totalActiveCustomers: 12, finished: 2 }, experts: [],
      }),
    })
    .mockResolvedValueOnce({
      ok: false, status: 503, headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({ error: 'busy' }),
    });
  try {
    render(<RetentionOverviewCombined />);
    expect(await screen.findByText(/Total Active: 12/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText(/Showing the last successful values/)).toBeTruthy();
    expect(screen.getByText(/Total Active: 12/)).toBeTruthy();
  } finally {
    global.fetch = originalFetch;
  }
});
