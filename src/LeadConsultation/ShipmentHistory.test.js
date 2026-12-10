import React from "react";
import { render, screen } from "@testing-library/react";
import ShipmentHistory from "./ShipmentHistory";

const fs = require("fs");
const path = require("path");

// jsdom does not resolve CSS variables, so check the rule that defines them covers this section.
test("shipment history is inside the scope that defines the warning colours", () => {
  const css = fs.readFileSync(path.join(__dirname, "CallBriefCard.css"), "utf8");
  const rule = css.match(/([^{}]*)\{[^{}]*--cb-wait-soft:[^{}]*\}/)[1];
  expect(rule.split(",").map(selector => selector.trim().split("\n").pop())).toContain(".cb-shipments");
});

test("hides an unreadable order date and still shows a good one", () => {
  const { container } = render(<ShipmentHistory orderFacts={[
    { text: "Bad date", source: "order", date: "not-a-date" },
    { text: "Good date", source: "order", date: "2026-12-05" },
  ]} />);
  expect(screen.getByText("Bad date")).toBeTruthy();
  expect(container.textContent).not.toContain("Invalid Date");
  expect(screen.getByText("order · 5 Dec")).toBeTruthy();
});
