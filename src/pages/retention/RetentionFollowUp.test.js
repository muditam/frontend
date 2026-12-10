import React from "react";
import { render, screen } from "@testing-library/react";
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
