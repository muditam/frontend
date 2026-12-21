import { teamOrderTotals, formatTaggedAmount } from './teamOrderDetails';

test('summary shows the sum of tagged amounts, including paise, instead of zero', () => {
  const totals = teamOrderTotals([
    { leadManagementOrders: 2, onlineSalesSheetOrders: 3, totalOrders: 5, onlineSalesSheetAmount: 9483.75 },
    { leadManagementOrders: 0, onlineSalesSheetOrders: 1, totalOrders: 1, onlineSalesSheetAmount: 1.86 },
  ]);
  expect(totals.onlineSalesSheetAmount).toBe(9485.61);
  expect(totals.totalOrders).toBe(6);
  expect(formatTaggedAmount(totals.onlineSalesSheetAmount)).toBe('₹9,485.61');
});

test('unavailable amounts remain distinct from genuine zero values', () => {
  const row = { leadManagementOrders: 0, onlineSalesSheetOrders: 1, totalOrders: 1 };
  expect(teamOrderTotals([row]).onlineSalesSheetAmount).toBeNull();
  expect(formatTaggedAmount(null)).toBe('—');
  expect(formatTaggedAmount(0)).toBe('₹0');
  expect(teamOrderTotals([{ ...row, onlineSalesSheetOrders: 0, totalOrders: 0 }]).onlineSalesSheetAmount).toBe(0);
});
