import React from "react";
import { render, screen } from "@testing-library/react";
import MasterRetention from "./MasterRetention";

afterEach(() => { delete global.fetch; });

test("follow-ups show their values without the internal id or AI evidence", async () => {
  const followUp = { _id: "6573internalid", date: "2026-12-07", note: "Taking the pack",
    autofill: { source: "ai", callId: "call-123", fingerprint: "f1", evidence: [{ quote: "My fasting is 142" }] } };
  global.fetch = jest.fn(async (url) => ({ ok: true, json: async () => String(url).includes("/api/leads/retention")
    ? { leads: [{ _id: "lead1", name: "Test lead", followUps: [followUp] }], total: 1 }
    : [] }));
  render(<MasterRetention />);
  expect(await screen.findByText("Filled by AI from call")).toBeInTheDocument();
  expect(screen.getByText(/Taking the pack/)).toBeInTheDocument();
  expect(screen.queryByText(/My fasting is 142|call-123|6573internalid/)).toBeNull();
  expect(screen.queryByText("Autofill:")).toBeNull();
});
