const MONTHS = {
  jan: "Jan", january: "Jan",
  feb: "Feb", february: "Feb",
  mar: "Mar", march: "Mar",
  apr: "Apr", april: "Apr",
  may: "May",
  jun: "Jun", june: "Jun",
  jul: "Jul", july: "Jul",
  aug: "Aug", august: "Aug",
  sep: "Sep", sept: "Sep", september: "Sep",
  oct: "Oct", october: "Oct",
  nov: "Nov", november: "Nov",
  dec: "Dec", december: "Dec",
};

export function canonicalDeliveredSalesMonthKey(key) {
  const match = String(key || "").trim().match(/^([A-Za-z]+)\s+(\d{2}|\d{4})$/);
  if (!match) return null;
  const month = MONTHS[match[1].toLowerCase()];
  if (!month) return null;
  return `${month} ${match[2].slice(-2)}`;
}

export function normalizeDeliveredSalesMonths(monthlySales = {}) {
  if (!monthlySales || typeof monthlySales !== "object" || Array.isArray(monthlySales)) return {};

  const groups = new Map();
  const unparsed = {};
  Object.entries(monthlySales).forEach(([key, value]) => {
    const canonical = canonicalDeliveredSalesMonthKey(key);
    if (!canonical) {
      unparsed[key] = value;
      return;
    }
    const candidates = groups.get(canonical) || [];
    candidates.push({ key, value, isCanonical: key === canonical });
    groups.set(canonical, candidates);
  });

  for (const [canonical, candidates] of groups) {
    const exact = candidates.find((candidate) => candidate.isCanonical);
    if (exact) {
      unparsed[canonical] = exact.value;
      continue;
    }
    const numeric = candidates.filter(({ value }) => Number.isFinite(Number(value)));
    if (numeric.length) {
      unparsed[canonical] = numeric.reduce((largest, candidate) =>
        Number(candidate.value) > Number(largest.value) ? candidate : largest
      ).value;
    } else {
      unparsed[canonical] = candidates[0].value;
    }
  }
  return unparsed;
}
