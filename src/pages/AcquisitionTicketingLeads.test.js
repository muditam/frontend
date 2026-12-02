import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("axios", () => {
  const client = { get: jest.fn(), patch: jest.fn() };
  return { create: () => client, __client: client };
});

const mockApi = require("axios").__client;
const AcquisitionTicketingLeads = require("./AcquisitionTicketingLeads").default;

const lead = {
  id: "widget:lead-1",
  source: "widget",
  status: "pending_lms",
  escalationAt: "2026-12-01T10:00:00.000Z",
  customer: { name: "Test Lead", phone: "9999999999" },
  assignedTo: { id: "agent-2", name: "Assigned Expert" },
  context: "Needs consultation",
};

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.setItem("user", JSON.stringify({ role: "Admin" }));
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
  mockApi.get.mockImplementation((url) => Promise.resolve({
    data: url.endsWith("/agents")
      ? { items: [{ id: "agent-2", name: "Assigned Expert" }] }
      : { items: [lead] },
  }));
  mockApi.patch
    .mockResolvedValueOnce({
      status: 207,
      data: {
        item: lead,
        assignmentSaved: true,
        retryable: true,
        warning: "Lead was assigned but could not be added to Consultation.",
        handoff: {
          handed: false,
          retryable: true,
          reason: "Lead was assigned but could not be added to Consultation.",
        },
      },
    })
    .mockResolvedValueOnce({
      status: 200,
      data: { item: lead, handoff: { handed: true, customerId: "customer-1" } },
    });
});

afterEach(cleanup);

test("uses the menubar permission as the single non-admin access source", async () => {
  sessionStorage.setItem("user", JSON.stringify({
    role: "Sales Agent",
    permissions: { menubar: { acquisitionLeads: true } },
  }));

  const { unmount } = render(<AcquisitionTicketingLeads />);
  await screen.findByText("Test Lead");
  expect(mockApi.get).toHaveBeenCalledWith("/api/ticketing-integration/acquisition-leads");
  unmount();

  jest.clearAllMocks();
  sessionStorage.setItem("user", JSON.stringify({
    role: "Sales Agent",
    permissions: { navbar: { acquisitionLeads: true } },
  }));
  render(<AcquisitionTicketingLeads />);

  expect(screen.getByText("You do not have permission to access Acquisition Leads.")).toBeTruthy();
  expect(mockApi.get).not.toHaveBeenCalled();
});

test("exposes accessible names for Source and Status filters", async () => {
  render(<AcquisitionTicketingLeads />);

  await screen.findByText("Test Lead");
  expect(screen.getByRole("combobox", { name: "Source" })).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Status" })).toBeTruthy();
});

test("shows a Consultation handoff failure and retries without clearing the assignment", async () => {
  render(<AcquisitionTicketingLeads />);

  await screen.findByText("Test Lead");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await screen.findByText(
    /Assignment saved\. Lead was assigned but could not be added to Consultation\./i
  );
  expect(screen.getByText("Assigned Expert")).toBeTruthy();
  expect(mockApi.patch).toHaveBeenCalledWith(
    "/api/ticketing-integration/acquisition-leads/widget:lead-1",
    { assignedTo: "agent-2", status: "active" }
  );

  fireEvent.click(screen.getByRole("button", { name: "Retry handoff" }));

  await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(2));
  await waitFor(() => {
    expect(screen.queryByText(/could not be added to Consultation/i)).toBeNull();
  });
});

test("restores a persisted failed handoff after reload and keeps retry available", async () => {
  const failedLead = {
    ...lead,
    existingExpert: {
      name: "Assigned Expert",
      from: "customer",
      handoffStatus: "failed",
      handoffRetryable: true,
      handoffReason: "Consultation details could not be saved. Retry the handoff.",
    },
  };
  mockApi.get.mockImplementation((url) => Promise.resolve({
    data: url.endsWith("/agents")
      ? { items: [{ id: "agent-2", name: "Assigned Expert" }] }
      : { items: [failedLead] },
  }));
  mockApi.patch.mockReset().mockResolvedValue({
    status: 200,
    data: { item: lead, handoff: { handed: true, customerId: "customer-1" } },
  });

  render(<AcquisitionTicketingLeads />);

  await screen.findByText("Assigned expert · Consultation handoff incomplete");
  expect(screen.getByText(/Assignment saved\. Consultation details could not be saved/i)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry handoff" }));

  await waitFor(() => expect(mockApi.patch).toHaveBeenCalledWith(
    "/api/ticketing-integration/acquisition-leads/widget:lead-1",
    { assignedTo: "agent-2", status: "active" }
  ));
});

test("searches the same order reference displayed in the table", async () => {
  const ticketingLead = {
    ...lead,
    id: "ticketing:lead-1",
    source: "ticketing",
    customer: { name: "Order Customer", phone: "9888888888" },
    order: { orderName: "#MA123", name: "different-field", products: [] },
  };
  mockApi.get.mockImplementation((url) => Promise.resolve({
    data: url.endsWith("/agents")
      ? { items: [{ id: "agent-2", name: "Assigned Expert" }] }
      : { items: [ticketingLead] },
  }));

  render(<AcquisitionTicketingLeads />);

  await screen.findByText("#MA123");
  fireEvent.change(screen.getByLabelText("Search name, phone or order"), {
    target: { value: "MA123" },
  });

  expect(screen.getByText("#MA123")).toBeTruthy();
  expect(screen.queryByText("No leads match these filters")).toBeNull();
});

test("moves to the last valid page when refreshed results shrink", async () => {
  const initialLeads = Array.from({ length: 26 }, (_, index) => ({
    ...lead,
    id: `widget:lead-${index + 1}`,
    customer: { ...lead.customer, name: `Lead ${index + 1}` },
  }));
  let leadLoads = 0;
  mockApi.get.mockImplementation((url) => {
    if (url.endsWith("/agents")) {
      return Promise.resolve({ data: { items: [{ id: "agent-2", name: "Assigned Expert" }] } });
    }
    leadLoads += 1;
    return Promise.resolve({
      data: { items: leadLoads === 1 ? initialLeads : initialLeads.slice(0, 5) },
    });
  });

  render(<AcquisitionTicketingLeads />);

  await screen.findByText("Lead 1");
  fireEvent.click(screen.getByLabelText("Go to next page"));
  await screen.findByText("Lead 26");

  fireEvent.click(screen.getByLabelText("Refresh"));

  await waitFor(() => expect(screen.queryByText("Lead 26")).toBeNull());
  expect(screen.getByText("Lead 1")).toBeTruthy();
  expect(screen.queryByText("No leads match these filters")).toBeNull();
});

test("keeps an excluded assigned expert visible and prevents an invalid save", async () => {
  const assignedToExcludedAgent = {
    ...lead,
    assignedTo: { id: "inactive-agent", name: "Inactive Expert" },
  };
  mockApi.get.mockImplementation((url) => Promise.resolve({
    data: url.endsWith("/agents")
      ? { items: [{ id: "active-agent", name: "Active Expert" }] }
      : { items: [assignedToExcludedAgent] },
  }));

  render(<AcquisitionTicketingLeads />);

  await screen.findByText("Inactive Expert");
  await screen.findByText("Assigned expert · inactive or excluded from assignment options");
  expect(screen.queryByLabelText("Expert")).toBeNull();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
});

test("preserves a completed lead status when saving an expert", async () => {
  const convertedLead = { ...lead, status: "converted" };
  mockApi.get.mockImplementation((url) => Promise.resolve({
    data: url.endsWith("/agents")
      ? { items: [{ id: "agent-2", name: "Assigned Expert" }] }
      : { items: [convertedLead] },
  }));
  mockApi.patch.mockReset().mockResolvedValue({
    status: 200,
    data: { item: convertedLead, handoff: { handed: true, customerId: "customer-1" } },
  });

  render(<AcquisitionTicketingLeads />);

  await screen.findByText("Test Lead");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(mockApi.patch).toHaveBeenCalledWith(
    "/api/ticketing-integration/acquisition-leads/widget:lead-1",
    { assignedTo: "agent-2", status: "converted" }
  ));
});
