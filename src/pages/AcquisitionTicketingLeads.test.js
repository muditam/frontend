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
  status: "active",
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
