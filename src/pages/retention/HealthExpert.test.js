import { customerListTone } from './HealthExpert';

test('uses green customer-list tone when coach purchase is confirmed', () => {
  expect(customerListTone({
    healthExpertCoachPurchase: { confirmedAt: '2026-12-01T10:00:00.000Z' },
    healthExpertOutreach: { current: { outcome: 'Connected – not interested' } },
  })).toBe('coach-purchased');
});

test('uses red customer-list tone for the current or latest not-interested outcome', () => {
  expect(customerListTone({
    healthExpertOutreach: { current: { outcome: 'Connected – not interested' } },
  })).toBe('not-interested');
  expect(customerListTone({
    healthExpertOutreach: { calls: [{ outcome: 'No answer' }, { outcome: 'Not interested' }] },
  })).toBe('not-interested');
});

test('keeps the default customer-list tone for other leads', () => {
  expect(customerListTone({
    healthExpertOutreach: { current: { outcome: 'Connected – interested' } },
  })).toBe('');
});
