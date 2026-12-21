// Use explicit customer-delivery labels, never a substring such as "deliver".
export function isCustomerDeliveredStatus(status) {
  const value = String(status || "").trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  return ["delivered", "delivered paid cod", "delivered & paid", "delivered & paid cod"].includes(value);
}
