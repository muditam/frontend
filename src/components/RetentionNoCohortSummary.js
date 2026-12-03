import React from "react";
import { Button, Typography } from "@mui/material";

// Keep these customers visible without bringing back a separate summary card.
export default function RetentionNoCohortSummary({ count = 0, onOpen }) {
  if (!(Number(count) > 0)) return null;
  return (
    <Typography component="div" variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
      Also included in Total Active:{" "}
      <Button size="small" onClick={onOpen} sx={{ textTransform: "none" }}>
        No cohort products: {Number(count).toLocaleString("en-IN")}
      </Button>
      {" "}— outside the supply-duration categories. View customers to see the details.
    </Typography>
  );
}
