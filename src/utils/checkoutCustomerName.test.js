import { checkoutCustomerName } from "./checkoutCustomerName";

describe("checkout customer identity", () => {
  test("uses the selected address when the phone profile has no name", () => {
    expect(checkoutCustomerName({ id: 123, first_name: " " }, { fullName: "Bhavin Rangoonwala" }))
      .toBe("Bhavin Rangoonwala");
  });

  test("prefers the customer profile over a different shipping recipient", () => {
    expect(checkoutCustomerName({ id: 123, first_name: "Bhavin", last_name: "Rangoonwala" }, { fullName: "Other Recipient" }))
      .toBe("Bhavin Rangoonwala");
  });

  test("accepts a last-name-only Shopify profile", () => {
    expect(checkoutCustomerName({ id: 123, last_name: "Bhavin" })).toBe("Bhavin");
  });

  test("still asks for a name when both sources are blank", () => {
    expect(checkoutCustomerName({ id: 123 }, { fullName: "  " })).toBe("");
  });

  test("an old order address cannot substitute for a missing Shopify identity", () => {
    expect(checkoutCustomerName({}, { fullName: "Bhavin Rangoonwala" })).toBe("");
  });
});
