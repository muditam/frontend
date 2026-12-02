import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import RetentionNoCohortSummary from './RetentionNoCohortSummary';

test('shows the missing category count and opens its existing drilldown', () => {
  const onOpen = jest.fn();
  render(<RetentionNoCohortSummary count={5} onOpen={onOpen} />);
  expect(screen.getByText(/Also included in Total Active/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'No cohort products: 5' }));
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test.each([0, undefined])('no extra summary card or empty message when count is %s', count => {
  const { container } = render(<RetentionNoCohortSummary count={count} onOpen={jest.fn()} />);
  expect(container.childElementCount).toBe(0);
});
