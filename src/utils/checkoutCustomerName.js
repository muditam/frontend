// Resolve a display name without changing the phone-matched Shopify identity.
export const checkoutCustomerName = (customer, selectedAddress) => {
  if (!customer?.id) return "";
  const profileName = [customer.first_name, customer.last_name]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
  return profileName || String(selectedAddress?.fullName || "").trim();
};
