import { getCurrentMonthRevenue } from "./GrowthTracker";

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each(["en-IN", "en-GB", "en-US"])("September revenue works with %s as the browser locale", locale => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 8, 15, 12));
  const original = Date.prototype.toLocaleString;
  jest.spyOn(Date.prototype, "toLocaleString").mockImplementation(function(language, options) {
    return original.call(this, !language || language === "default" ? locale : language, options);
  });
  for (const key of ["Sep 26", "Sept 26", "September 2026"]) {
    expect(getCurrentMonthRevenue({ monthlyDeliveredSales: { [key]: 450000.50 } }))
      .toEqual({ monthKey: "Sep 26", revenue: 450000.50 });
  }
  expect(getCurrentMonthRevenue({ monthlyDeliveredSales: { "Sep 26": 450000, "Sept 26": 500000 } }))
    .toEqual({ monthKey: "Sep 26", revenue: 450000 });
  expect(getCurrentMonthRevenue({ monthlyDeliveredSales: { "Sep 26": 0 } }).revenue).toBe(0);
  expect(getCurrentMonthRevenue({ monthlyDeliveredSales: { "Aug 26": 450000 } }).revenue).toBeNull();
});
