import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import axios from "axios";
import RetentionFollowUp from "./RetentionFollowUp";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("../../LeadConsultation/PatientAnalysisPanel", () => () => null);

const id = (iso) => `${Math.floor(Date.parse(iso) / 1000).toString(16)}0000000000000000`;
const card = (note, created, extra = {}) => ({ _id: id(created), date: "", note,
  currentSugar: { fasting: "", pp: "" }, takingSupplements: "", sendingGlucometerPhotos: "", hba1cTestDone: "", drop: "", ...extra });

const august = card("August, no date", "2026-08-10T10:00:00Z");
const november = card("November, dated", "2026-11-20T10:00:00Z", { date: "2026-11-20" });
// Filled today from an older call.
const fromCall = card("AI, 5 November call", "2026-12-10T10:00:00Z",
  { date: "2026-11-05", autofill: { source: "ai", callStartedAt: "2026-11-05T10:00:00Z", transcriptId: "t1" } });

test.each([
  ["stored oldest first", [august, november, fromCall]],
  ["stored newest first", [november, fromCall, august]],
])("shows the latest card on top, whether %s", async (_name, followUps) => {
  axios.get.mockResolvedValue({ data: { followUps } });
  render(<RetentionFollowUp contactNumber="9999999999" />);
  const notes = async () => (await screen.findAllByLabelText(/Notes & remarks/)).map((field) => field.value);
  await screen.findByDisplayValue("November, dated");
  expect(await notes()).toEqual(["November, dated", "AI, 5 November call", "August, no date"]);
  expect(screen.getByDisplayValue("November, dated")).toBeEnabled();
  expect(screen.getByDisplayValue("August, no date")).toBeDisabled();
});

test("an AI card under the agent's newer card can still be corrected and deleted", async () => {
  // The agent wrote their card after the call started, with a date a few days ahead.
  const typed = card("Next call planned", "2026-12-10T11:00:00Z", { date: "2026-12-15" });
  const older = card("Last week", "2026-12-01T10:00:00Z", { date: "2026-12-01" });
  const ai = card("Heard on the call", "2026-12-10T10:45:00Z",
    { date: "2026-12-10", autofill: { source: "ai", callStartedAt: "2026-12-10T10:30:00Z", transcriptId: "t2" } });
  axios.get.mockResolvedValue({ data: { followUps: [older, ai, typed] } });
  axios.post.mockResolvedValue({ data: {} });
  render(<RetentionFollowUp contactNumber="9999999999" />);
  expect(await screen.findByDisplayValue("Heard on the call")).toBeEnabled();
  expect(screen.getByDisplayValue("Next call planned")).toBeEnabled();
  expect(screen.getByDisplayValue("Last week")).toBeDisabled();
  const buttons = screen.getAllByRole("button", { name: "Delete follow-up" });
  expect(buttons).toHaveLength(2);
  fireEvent.click(buttons[1]);
  expect(screen.queryByDisplayValue("Heard on the call")).toBeNull();
  expect(axios.post.mock.calls.at(-1)[1].followUps.map((f) => f.note)).toEqual(["Next call planned", "Last week"]);
});
