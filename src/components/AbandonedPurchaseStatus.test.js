import React from "react";
import { render, screen } from "@testing-library/react";
import AbandonedPurchaseStatus from "./AbandonedPurchaseStatus";

test("purchase order number is visible and accessible without hover", () => {
  render(
    <AbandonedPurchaseStatus
      row={{ purchaseStatus: "purchased", purchaseOrderName: "#MA123" }}
    />
  );

  expect(screen.getByText("Purchased")).toBeInTheDocument();
  expect(screen.getByLabelText("Related purchase order #MA123")).toHaveTextContent("Order #MA123");
});

test("does not render an order detail when no purchase is matched", () => {
  render(<AbandonedPurchaseStatus row={{ purchaseStatus: "not_purchased" }} />);

  expect(screen.getByText("Not purchased")).toBeInTheDocument();
  expect(screen.queryByText(/Order #/)).not.toBeInTheDocument();
});
