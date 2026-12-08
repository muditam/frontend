import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import axios from "axios";
import DeliveredHistory from "./DeliveredHistory";

jest.mock("axios", () => ({ get: jest.fn(), put: jest.fn() }));
const month = new Date().toLocaleString("en-US", { month: "short", year: "2-digit" });
const employee = (index) => ({
  _id: String(index), fullName: `Agent ${String(index).padStart(3, "0")}`,
  role: "Sales Agent", monthlyDeliveredSales: { [month]: 5, "Mar 24": 7 },
});

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem("user", JSON.stringify({ role: "Manager", fullName: "Manager" }));
  jest.clearAllMocks();
});

test("large histories paginate employees, show all months, and preserve edits", async () => {
  const employees = Array.from({ length: 105 }, (_, i) => employee(i));
  axios.get.mockResolvedValue({ data: employees });
  render(<DeliveredHistory />);
  const input = await screen.findByLabelText(`Agent 000 ${month} delivered sales`);
  const monthCount = (new Date().getFullYear() - 2024) * 12 + new Date().getMonth() - 2 + 1;
  expect(screen.getAllByRole("spinbutton")).toHaveLength(10 * monthCount);
  expect(screen.getByRole("columnheader", { name: "Mar 24" })).toBeTruthy();
  expect(screen.getByRole("columnheader", { name: month })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Older months" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Newer months" })).toBeNull();
  expect(screen.queryByText("Agent 010")).toBeNull();
  expect(screen.getAllByText("12")).toHaveLength(10);
  fireEvent.change(input, { target: { value: "9" } });
  fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));
  expect(screen.getByText("Agent 010")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Go to previous page" }));
  expect(screen.getByLabelText(`Agent 000 ${month} delivered sales`).value).toBe("9");
  expect(employees[0].monthlyDeliveredSales[month]).toBe(5);
  expect(axios.get).toHaveBeenCalledTimes(1);
});

test("saves only edited employees and retries only the remaining failed save", async () => {
  axios.get.mockResolvedValue({ data: [employee(0), employee(1), employee(2)] });
  axios.put.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("Temporary failure")).mockResolvedValue({});
  render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: "9" } });
  fireEvent.change(screen.getByLabelText(`Agent 001 ${month} delivered sales`), { target: { value: "10" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await screen.findByText(/Some changes could not be saved/);
  expect(axios.put).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText(`Agent 001 ${month} delivered sales`).value).toBe("10");
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(axios.put).toHaveBeenCalledTimes(3));
  expect(axios.put.mock.calls[2][0]).toMatch(/\/1\/monthly-sales$/);
  await waitFor(() => expect(screen.getByRole("button", { name: "Save Changes" }).disabled).toBe(true));
});

test("load failures show a retry and agent history remains read-only", async () => {
  sessionStorage.setItem("user", JSON.stringify({ role: "Sales Agent", fullName: "Agent 000" }));
  axios.get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ data: [employee(0)] });
  render(<DeliveredHistory />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  await screen.findByText("Agent 000");
  expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "Save Changes" })).toBeNull();
});

test("search and role filters reset pagination, year totals stay accurate, and hidden edits survive", async () => {
  axios.get.mockResolvedValue({ data: [
    ...Array.from({ length: 15 }, (_, i) => employee(i)),
    { ...employee(20), fullName: "Nehal Joshi", role: "Retention Agent" },
  ] });
  render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: "9" } });
  fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));
  fireEvent.change(screen.getByLabelText("Search employee"), { target: { value: "  NEH jos  " } });
  expect(screen.getByText("Nehal Joshi")).toBeTruthy();
  expect(screen.getByText("1–1 of 1")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Role"), { target: { value: "sales agent" } });
  expect(screen.getByText("No employees match your filters.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Role"), { target: { value: "retention agent" } });
  fireEvent.change(screen.getByLabelText("Year"), { target: { value: "2024" } });
  expect(screen.getByRole("columnheader", { name: "2024 Sales" })).toBeTruthy();
  expect(screen.getByRole("columnheader", { name: "Dec 24" })).toBeTruthy();
  expect(within(screen.getByText("Nehal Joshi").closest("tr")).getByText("7")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText(`Agent 000 ${month} delivered sales`).value).toBe("9");
  expect(screen.getByRole("button", { name: "Save Changes" }).disabled).toBe(false);
  expect(axios.get).toHaveBeenCalledTimes(1);
});
