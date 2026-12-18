const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export function formatTaggedAmount(value) {
  return typeof value === 'number' && Number.isFinite(value) ? currency.format(value) : '—';
}

export function teamOrderTotals(rows) {
  const totals = { leadManagementOrders: 0, onlineSalesSheetOrders: 0, onlineSalesSheetAmount: 0, totalOrders: 0 };
  let amountPaise = 0;
  let missingAmount = false;
  for (const row of rows) {
    totals.leadManagementOrders += row.leadManagementOrders;
    totals.onlineSalesSheetOrders += row.onlineSalesSheetOrders;
    totals.totalOrders += row.totalOrders;
    if (row.onlineSalesSheetOrders > 0) {
      if (typeof row.onlineSalesSheetAmount !== 'number' || !Number.isFinite(row.onlineSalesSheetAmount)) missingAmount = true;
      else amountPaise += Math.round(row.onlineSalesSheetAmount * 100);
    }
  }
  totals.onlineSalesSheetAmount = missingAmount ? null : amountPaise / 100;
  return totals;
}
