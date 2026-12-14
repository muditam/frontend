import React from "react";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import axios from "axios";
import DeliveredHistory from "./DeliveredHistory";
import { clearCachedData } from "../../utils/apiCache";

jest.mock("axios", () => ({ get: jest.fn(), put: jest.fn() }));
const month = new Date().toLocaleString("en-US", { month: "short", year: "2-digit" });
const employee = (index) => ({
  _id: String(index), fullName: `Agent ${String(index).padStart(3, "0")}`,
  role: "Sales Agent", monthlyDeliveredSales: { [month]: 5, "Mar 24": 7 },
});

beforeEach(() => {
  clearCachedData("delivered-history:");
  sessionStorage.clear();
  sessionStorage.setItem("user", JSON.stringify({ role: "Manager", fullName: "Manager" }));
  jest.resetAllMocks();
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
  const savedResponse = async (url, body) => {
    const id = url.match(/\/([^/]+)\/monthly-sales$/)[1];
    return { data: { ...employee(Number(id)), monthlyDeliveredSales: { ...employee(Number(id)).monthlyDeliveredSales, ...body.monthlyDeliveredSales } } };
  };
  axios.put.mockImplementationOnce(savedResponse).mockRejectedValueOnce(new Error("Temporary failure")).mockImplementation(savedResponse);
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


test("sends only edited months with their original values and adopts newer untouched totals", async () => {
  axios.get.mockResolvedValue({ data: [employee(0)] });
  axios.put.mockResolvedValue({ data: { ...employee(0), monthlyDeliveredSales: { [month]: 9, "Mar 24": 8 } } });
  render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: "9" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(axios.put).toHaveBeenCalledTimes(1));
  expect(axios.put.mock.calls[0][1]).toEqual({ monthlyDeliveredSales: { [month]: 9 }, expectedMonthlyDeliveredSales: { [month]: 5 } });
  await waitFor(() => expect(screen.getByLabelText("Agent 000 Mar 24 delivered sales").value).toBe("8"));
});

test("stale save retains edits and offers an explicit reload before saving again", async () => {
  axios.get.mockResolvedValueOnce({ data: [employee(0)] }).mockResolvedValueOnce({ data: [{ ...employee(0), monthlyDeliveredSales: { [month]: 6 } }] });
  axios.put.mockRejectedValue({ response: { status: 409 } });
  render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: "9" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  const reload = await screen.findByRole("button", { name: "Reload latest" });
  expect(screen.getByLabelText(`Agent 000 ${month} delivered sales`).value).toBe("9");
  expect(screen.getByRole("button", { name: "Save Changes" }).disabled).toBe(true);
  fireEvent.click(reload);
  await waitFor(() => expect(screen.getByLabelText(`Agent 000 ${month} delivered sales`).value).toBe("6"));
});


test("a correction to zero stays zero after a fresh load", async () => {
  const initial = { ...employee(0), autoMonthlyDeliveredSales: { [month]: 5 } };
  const saved = { ...initial, monthlyDeliveredSales: { ...initial.monthlyDeliveredSales, [month]: 0 } };
  axios.get.mockResolvedValueOnce({ data: [initial] }).mockResolvedValueOnce({ data: [saved] });
  axios.put.mockResolvedValue({ data: saved });
  const view = render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Save Changes" }).disabled).toBe(true));
  view.unmount();
  render(<DeliveredHistory />);
  expect((await screen.findByLabelText(`Agent 000 ${month} delivered sales`)).value).toBe("0");
});

test("an unconfirmed save keeps edits pending instead of pretending it succeeded", async () => {
  axios.get.mockResolvedValue({ data: [employee(0)] });
  axios.put.mockResolvedValue({ data: {} });
  render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await screen.findByText(/Some changes could not be saved/);
  expect(screen.getByRole("button", { name: "Save Changes" }).disabled).toBe(false);
  expect(screen.getByLabelText(`Agent 000 ${month} delivered sales`).value).toBe("0");
});

test('clickable breakdown distinguishes automatic revenue, signed adjustments and unsaved totals without requests', async () => {
  axios.get.mockResolvedValue({ data: {
    items: [{ ...employee(0), monthlyDeliveredSales: { [month]: 400 }, manualMonthlyDeliveredSales: { [month]: -100 }, autoMonthlyDeliveredSales: { [month]: 500 } }],
    sync: { status: 'pending', lastPublishedAt: '2026-12-14T00:00:00Z', coveredThrough: '2026-12-12T21:45:00Z' },
  } });
  render(<DeliveredHistory />);
  fireEvent.change(await screen.findByLabelText(`Agent 000 ${month} delivered sales`), { target: { value: '300' } });
  expect(screen.getByRole('status').textContent).toContain('Backlog pending');
  expect(screen.getByRole('status').textContent).toContain('IST');
  expect(screen.getByRole('status').textContent).toContain('Fully checked through');
  const button = screen.getByRole('button', { name: 'View Agent 000 sales breakdown' });
  expect(screen.getAllByRole('button', { name: /sales breakdown$/ })).toHaveLength(1);
  act(() => button.focus());
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Warn: Values through August 2026 were entered manually.')).toBeTruthy();
  expect(within(dialog).queryByRole('button', { name: 'Aug 26' })).toBeNull();
  expect(within(dialog).queryByRole('button', { name: 'Mar 24' })).toBeNull();
  expect(within(dialog).queryByText(/Automatic revenue:/)).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: month }));
  expect(within(dialog).getByText('Automatic revenue: ₹500.00')).toBeTruthy();
  expect(within(dialog).getByText('Manual amount / adjustment: -₹100.00')).toBeTruthy();
  expect(within(dialog).getByText('Saved total: ₹400.00')).toBeTruthy();
  expect(within(dialog).getByText('Unsaved total: ₹300.00')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(axios.put).not.toHaveBeenCalled();
});

test.each([['complete', 'Complete'], ['not_synced', 'Not synced yet'], ['unavailable', 'Sync status unavailable']])('shows %s sync status even without employee rows', async (status, label) => {
  axios.get.mockResolvedValue({ data: { items: [], sync: { status } } });
  render(<DeliveredHistory />);
  expect((await screen.findByRole('status')).textContent).toBe(label);
});
