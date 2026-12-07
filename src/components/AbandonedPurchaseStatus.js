import React from "react";
import { Chip, Stack, Typography } from "@mui/material";

export function purchaseStatusProps(row) {
  switch (row?.purchaseStatus) {
    case "purchased_multiple":
      return { label: "Purchased multiple", color: "success" };
    case "purchased_upsell":
      return { label: "Purchased upsell", color: "success" };
    case "purchased":
      return { label: "Purchased", color: "success" };
    case "cancelled":
      return { label: "Cancelled", color: "error" };
    case "not_purchased":
      return { label: "Not purchased", color: "default" };
    default:
      return { label: "Unknown", color: "warning" };
  }
}

export default function AbandonedPurchaseStatus({ row }) {
  return (
    <Stack spacing={0.5} alignItems="flex-start">
      <Chip
        size="small"
        variant={row?.purchaseStatus === "not_purchased" ? "outlined" : "filled"}
        {...purchaseStatusProps(row)}
      />
      {row?.purchaseOrderName && (
        <Typography
          variant="caption"
          color="text.secondary"
          aria-label={`Related purchase order ${row.purchaseOrderName}`}
        >
          Order {row.purchaseOrderName}
        </Typography>
      )}
    </Stack>
  );
}
