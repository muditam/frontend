import React from "react";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import axios from "axios";

jest.mock("axios", () => ({ create: jest.fn(), get: jest.fn(), post: jest.fn() }));
jest.mock("./CallBriefCard", () => ({ brief, onLog, onViewMissingDetails, missingDetailsOpen }) => <div>
  Saved brief loaded
  {brief.savedOutcome && <span>Outcome: {brief.savedOutcome.label}</span>}
  <button type="button" onClick={() => onLog({ label: "Call back" })}>Log call back</button>
  <button type="button" onClick={onViewMissingDetails}>{missingDetailsOpen ? "Hide missing details" : "View missing details"}</button>
</div>);
axios.create.mockReturnValue(axios);
process.env.REACT_APP_PATIENT_ANALYSIS_ENABLED = "true";
const PatientAnalysisPanel = require("./PatientAnalysisPanel").default;
const apiOptions = axios.create.mock.calls[0][0];

beforeEach(() => {
  jest.useFakeTimers();
  axios.get.mockReset();
  axios.post.mockReset();
  sessionStorage.setItem("user", JSON.stringify({ permissions: { menubar: { "ai-brief": true } } }));
});
afterEach(() => {
  jest.useRealTimers();
  sessionStorage.clear();
});

test.each([
  ["menubar permission", { permissions: { menubar: { "ai-brief": true } } }],
  ["navbar permission", { permissions: { navbar: { "ai-brief": true } } }],
  ["admin role", { role: "admin" }],
  ["super admin role", { role: "Super Admin" }],
  ["developer role", { role: "developer" }],
])("shows the call brief button for %s", (_name, user) => {
  sessionStorage.setItem("user", JSON.stringify(user));
  render(<PatientAnalysisPanel customerId="123" />);
  expect(screen.getByRole("button", { name: /patient call brief/i })).toBeTruthy();
});

test("consultation permission alone hides the AI button and makes no requests", () => {
  sessionStorage.setItem("user", JSON.stringify({ permissions: { menubar: { consultation: true } } }));
  render(<PatientAnalysisPanel customerId="123" />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(axios.get).not.toHaveBeenCalled();
});

test.each(["completed", "failed"])("stops polling on API job.status=%s", async status => {
  let briefReads = 0;
  axios.get.mockImplementation(async url => {
    if (url.includes("/jobs/")) return { data: { job: {
      status, errorMessage: "Generation failed at provider",
      result: status === "completed" ? { status: "unchanged" } : null,
    } } };
    if (url.includes("/call-briefs/")) return { data: { brief: ++briefReads > 1 && status === "completed" ? { version: 3 } : null } };
    return { data: { analysis: null } };
  });
  axios.post.mockResolvedValue({ data: { job: { jobId: "job-1" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  fireEvent.click(screen.getByRole("button", { name: /patient call brief/i }));
  await act(async () => { jest.advanceTimersByTime(0); });
  fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i }));
  await act(async () => { jest.advanceTimersByTime(0); });
  await act(async () => { jest.advanceTimersByTime(2000); });
  const expectedText = status === "completed" ? "Saved brief loaded" : "Generation failed at provider";
  expect(screen.getByText(expectedText)).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(120000); });
  expect(axios.get.mock.calls.filter(([url]) => url.includes("/jobs/"))).toHaveLength(1);
});

async function openPanel() {
  await act(async () => { jest.advanceTimersByTime(300); });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /patient call brief/i })); });
}
async function startSource() {
  fireEvent.click(screen.getByText("View source history (optional)"));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /(refresh|prepare) source history/i })); });
}

test("opens a simple missing-details list from saved Presales and Consultation values", async () => {
  axios.get.mockImplementation(async url => {
    if (url === "/api/consultation-details") return { data: [{
      presales: { fastingSugar: 150, gender: "Female" },
      consultation: { symptoms: ["Fatigue"], selectedProducts: ["Karela Jamun Fizz"] },
    }] };
    return { data: { brief: { version: 1, patient: { name: "Test patient" }, language: "English" }, analysis: null } };
  });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /view missing details/i })); });
  const details = within(screen.getByRole("region", { name: /missing patient details/i }));
  expect(details.getByText("HbA1c (%)")).toBeTruthy();
  expect(details.getByText("Current Medications")).toBeTruthy();
  expect(details.queryByText("Fasting Sugar Levels")).toBeNull();
  expect(details.queryByText("Symptoms")).toBeNull();
  const askedHba1c = details.getByRole("checkbox", { name: "Asked HbA1c (%)" });
  expect(askedHba1c.checked).toBe(false);
  fireEvent.click(askedHba1c);
  expect(askedHba1c.checked).toBe(true);
  expect(details.getByText("Asked during this call")).toBeTruthy();
  expect(axios.get).toHaveBeenCalledWith("/api/consultation-details", expect.objectContaining({ params: { customerId: "123" } }));
});

test("does not mark HbA1c missing when it is saved in lead history", async () => {
  axios.get.mockImplementation(async url => {
    if (url === "/api/consultation-details") return { data: [{ presales: {}, consultation: {} }] };
    if (url === "/api/leads/123") return { data: { details: { hba1c: 8 } } };
    return { data: { brief: { version: 1, patient: { name: "Milin Dusane" }, language: "English" }, analysis: null } };
  });
  render(<PatientAnalysisPanel customerId="123" patientId="lead:123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /view missing details/i })); });

  const details = within(screen.getByRole("region", { name: /missing patient details/i }));
  expect(details.queryByText("HbA1c (%)")).toBeNull();
  expect(axios.get).toHaveBeenCalledWith("/api/leads/123", expect.objectContaining({ signal: expect.anything() }));
});

test("source history accepts raw state and reloads saved analysis on completion", async () => {
  let reads = 0;
  axios.get.mockImplementation(async url => {
    if (url.includes("/jobs/")) return { data: { job: { state: "completed" } } };
    if (url.includes("/call-briefs/")) return { data: { brief: null } };
    return { data: { analysis: ++reads > 1 ? { version: 2, summary: { callSummary: "Verified call summary" } } : null } };
  });
  axios.post.mockResolvedValue({ data: { job: { jobId: "summary-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await startSource();
  expect(screen.getByText("Verified call summary")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test.each(["brief", "analysis"])("%s polling has a deadline and leaves close and retry available", async kind => {
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status: "queued" } } } : { data: { brief: null, analysis: null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "waiting-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  if (kind === "analysis") await startSource();
  else await act(async () => { fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i })); });
  await act(async () => { jest.advanceTimersByTime(5 * 60 * 1000); });
  expect(screen.getByText(/Still processing in the background/)).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByRole("button", { name: /^close$/i }).disabled).toBe(false);
});

test.each(["brief", "analysis"])("closing during %s cancels polling; reopening loads saved results", async kind => {
  let saved = false;
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status: "queued" } } }
    : { data: { brief: saved ? { version: 2 } : null, analysis: null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "waiting-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  if (kind === "analysis") await startSource();
  else await act(async () => { fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i })); });
  const calls = axios.get.mock.calls.length;
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^close$/i })); });
  await act(async () => { jest.advanceTimersByTime(15000); });
  expect(axios.get).toHaveBeenCalledTimes(calls);
  saved = true;
  await openPanel();
  expect(screen.getByText("Saved brief loaded")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("patient change aborts an in-flight request and ignores its late completion", async () => {
  let resolveJob;
  let jobSignal;
  axios.get.mockImplementation((url, options) => {
    if (url.includes("/jobs/")) {
      jobSignal = options.signal;
      return new Promise(resolve => { resolveJob = resolve; });
    }
    return Promise.resolve({ data: { brief: null, analysis: null } });
  });
  axios.post.mockResolvedValue({ data: { job: { jobId: "waiting-job" } } });
  const view = render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i })); });
  view.rerender(<PatientAnalysisPanel customerId="456" />);
  expect(jobSignal.aborted).toBe(true);
  const calls = axios.get.mock.calls.length;
  await act(async () => { resolveJob({ data: { job: { status: "completed" } } }); });
  expect(axios.get).toHaveBeenCalledTimes(calls);
  await openPanel();
  expect(screen.queryByText("Saved brief loaded")).toBeNull();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("lost job status falls back to a newly saved brief", async () => {
  let reads = 0;
  axios.get.mockImplementation(async url => {
    if (url.includes("/jobs/")) throw new Error("Job not found");
    if (url.includes("/call-briefs/")) return { data: { brief: ++reads > 1 ? { version: 2 } : null } };
    return { data: { analysis: null } };
  });
  axios.post.mockResolvedValue({ data: { job: { jobId: "pruned-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i })); });
  expect(screen.getByText("Saved brief loaded")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.queryByText("Job not found")).toBeNull();
});

test("unmount aborts outstanding HTTP requests", async () => {
  let signal;
  axios.get.mockImplementation((_url, options) => {
    signal = options.signal;
    return new Promise(() => {});
  });
  const view = render(<PatientAnalysisPanel customerId="123" />);
  fireEvent.click(screen.getByRole("button", { name: /patient call brief/i }));
  view.unmount();
  expect(signal.aborted).toBe(true);
});

test("malformed job responses stop the spinner instead of polling forever", async () => {
  axios.get.mockResolvedValue({ data: {} });
  axios.post.mockResolvedValue({ data: { job: { jobId: "broken-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await startSource();
  expect(screen.getByText(/Unable to read generation progress/)).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("rapid clicks submit only one job and requests have a finite timeout", async () => {
  expect(apiOptions.timeout).toBe(20000);
  axios.get.mockResolvedValue({ data: { brief: null, analysis: null } });
  axios.post.mockImplementation(() => new Promise(() => {}));
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  const button = screen.getByRole("button", { name: /prepare call brief/i });
  await act(async () => { fireEvent.click(button); fireEvent.click(button); });
  expect(axios.post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
  expect(axios.post.mock.calls[0][2].signal.aborted).toBe(true);
});

test("shows pending Zoom notice with saved content, then loads finished outputs without reloading the site", async () => {
  let status = "pending";
  axios.get.mockImplementation(async url => ({ data: {
    pipelineStatus: { status, pendingCount: status === "pending" ? 1 : 0 },
    ...(url.includes("call-briefs") ? { brief: { version: status === "ready" ? 2 : 1 } } : { analysis: null }),
  } }));
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  expect(screen.getByText(/Zoom’s transcript is still processing/)).toBeTruthy();
  expect(screen.getByText("Saved brief loaded")).toBeTruthy();
  expect(screen.getByRole("button", { name: /refresh call brief/i }).disabled).toBe(true);
  status = "ready";
  await act(async () => { jest.advanceTimersByTime(15000); });
  expect(screen.queryByText(/Zoom’s transcript is still processing/)).toBeNull();
  expect(screen.getByRole("button", { name: /refresh call brief/i }).disabled).toBe(true);
  expect(axios.post).not.toHaveBeenCalled();
});

test("keeps both refresh actions disabled when saved outputs have no new activity", async () => {
  axios.get.mockImplementation(async url => ({ data: {
    pipelineStatus: { status: "ready", pendingCount: 0 },
    ...(url.includes("call-briefs")
      ? { brief: { version: 1, hasNewActivity: false, needsRefresh: false } }
      : { analysis: { version: 1, summary: {} } }),
  } }));
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  expect(screen.getByRole("button", { name: /refresh call brief/i }).disabled).toBe(true);
  fireEvent.click(screen.getByText("View source history (optional)"));
  expect(screen.getByRole("button", { name: /refresh source history/i }).disabled).toBe(true);
});

test("opening the panel generates missing outputs once when the pipeline is ready", async () => {
  axios.get.mockImplementation(async url => ({ data: {
    pipelineStatus: { status: "ready", pendingCount: 0 },
    ...(url.includes("call-briefs") ? { brief: null } : { analysis: null }),
  } }));
  axios.post.mockResolvedValue({ data: { status: "unchanged" } });
  render(<PatientAnalysisPanel customerId="123" />);

  await openPanel();
  await act(async () => { jest.advanceTimersByTime(0); });
  expect(axios.post.mock.calls.map(([url]) => url).sort()).toEqual([
    "/api/call-briefs/customer%3A123/refresh",
    "/api/v1/patients/customer%3A123/analysis",
  ]);

  fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
  await openPanel();
  await act(async () => { jest.advanceTimersByTime(0); });
  expect(axios.post).toHaveBeenCalledTimes(2);
});

test("opening a retryable fallback refreshes it once but a valid brief stays read-only", async () => {
  let retryRecommended = true;
  axios.get.mockImplementation(async url => ({ data: {
    pipelineStatus: { status: "ready", pendingCount: 0 },
    ...(url.includes("call-briefs")
      ? { brief: { version: 4, retryRecommended, fallbackReason: retryRecommended ? "model_unavailable" : null } }
      : { analysis: { version: 2, summary: {} } }),
  } }));
  axios.post.mockResolvedValue({ data: { status: "unchanged" } });
  render(<PatientAnalysisPanel customerId="123" />);

  await openPanel();
  await act(async () => { jest.advanceTimersByTime(0); });
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post.mock.calls[0][0]).toBe("/api/call-briefs/customer%3A123/refresh");

  fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
  retryRecommended = false;
  await openPanel();
  await act(async () => { jest.advanceTimersByTime(0); });
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test("manual request deferred by a newly arrived call exits loading without a job ID error", async () => {
  axios.get.mockResolvedValue({ data: { brief: null, analysis: null } });
  axios.post.mockResolvedValue({ data: { status: "waiting_for_transcript", pipelineStatus: { status: "retrying", pendingCount: 1 } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i })); });
  expect(screen.getByText(/We’ll retry automatically/)).toBeTruthy();
  expect(screen.queryByText(/job was not created/)).toBeNull();
  expect(screen.queryByRole("progressbar")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
  const requests = axios.get.mock.calls.length;
  await act(async () => { jest.advanceTimersByTime(60000); });
  expect(axios.get.mock.calls.length).toBe(requests);
});

test("pending transcript checks stop after ten minutes with actionable wording", async () => {
  axios.get.mockResolvedValue({ data: { pipelineStatus: { status: "pending", pendingCount: 1 }, brief: null, analysis: null } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  for (let i = 0; i < 40; i++) await act(async () => { jest.advanceTimersByTime(15000); });
  expect(screen.getByText(/Automatic checks in this panel have paused/)).toBeTruthy();
  const requests = axios.get.mock.calls.length;
  await act(async () => { jest.advanceTimersByTime(60000); });
  expect(axios.get.mock.calls.length).toBe(requests);
});

test("source history shows queued then generating and clears the spinner after 30 seconds", async () => {
  let status = "queued";
  let saved = false;
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status, result: status === "completed" ? { status: "completed" } : null } } }
    : { data: { brief: null, analysis: saved ? { version: 1, summary: { callSummary: "Background summary ready" } } : null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "source-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel(); await startSource();
  expect(screen.getByText(/Queued—waiting for processing/)).toBeTruthy();
  expect(screen.queryByText(/No stored analysis exists/)).toBeNull();
  expect(screen.queryByRole("progressbar")).toBeNull();
  status = "summarizing";
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(screen.getByText(/Generating from available/)).toBeTruthy();
  expect(screen.getByRole("progressbar")).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(30000); });
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByText(/Still processing in the background/)).toBeTruthy();
  saved = true; status = "completed";
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(screen.getByText("Background summary ready")).toBeTruthy();
  expect(screen.queryByText(/Still processing in the background/)).toBeNull();
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test("check status after polling deadline resumes the same job without another POST", async () => {
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status: "queued" } } } : { data: { brief: null, analysis: null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "original-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel(); await startSource();
  await act(async () => { jest.advanceTimersByTime(5 * 60 * 1000); });
  const before = axios.get.mock.calls.filter(([url]) => url.includes('/jobs/')).length;
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^check status$/i })); });
  expect(axios.post).toHaveBeenCalledTimes(1);
  const polls = axios.get.mock.calls.filter(([url]) => url.includes('/jobs/'));
  expect(polls.length).toBeGreaterThan(before);
  expect(polls.every(([url]) => url.endsWith('/jobs/original-job'))).toBe(true);
});

test("completed job without saved analysis reports a missing result instead of silent success", async () => {
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status: "completed", result: { status: "skipped" } } } } : { data: { brief: null, analysis: null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "skipped-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel(); await startSource();
  expect(screen.getByText(/job finished without a saved result/)).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

const advancePolls = async count => {
  for (let i = 0; i < count; i++) await act(async () => { jest.advanceTimersByTime(3000); });
};

test.each(["queued", "summarizing"])("shows a brief saved while its job still reads %s", async status => {
  let saved = false;
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status } } }
    : { data: { brief: saved ? { version: 1 } : null, analysis: null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "lagging-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /prepare call brief/i })); });
  saved = true;
  await advancePolls(3);
  expect(screen.getByText("Saved brief loaded")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /preparing/i })).toBeNull();
  expect(screen.queryByText(/Call brief:/)).toBeNull();
  const requests = axios.get.mock.calls.length;
  await advancePolls(5);
  expect(axios.get).toHaveBeenCalledTimes(requests);
});

test("an unchanged old brief or a failed saved-result check does not end a pending refresh", async () => {
  let failReads = false;
  let version = 1;
  axios.get.mockImplementation(async url => {
    if (url.includes("/jobs/")) return { data: { job: { status: "queued" } } };
    if (failReads) throw new Error("Temporary read failure");
    return { data: { brief: { version, hasNewActivity: version === 1 }, analysis: null } };
  });
  axios.post.mockResolvedValue({ data: { job: { jobId: "refresh-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /refresh call brief/i })); });
  await advancePolls(3);
  expect(screen.getByText(/Queued—waiting for processing/)).toBeTruthy();
  failReads = true;
  await advancePolls(3);
  expect(screen.getByText(/Queued—waiting for processing/)).toBeTruthy();
  expect(screen.queryByText("Temporary read failure")).toBeNull();
  failReads = false;
  version = 2;
  await advancePolls(3);
  expect(screen.queryByText(/Queued—waiting for processing/)).toBeNull();
});

test("a brief requested before an outcome was saved does not undo it", async () => {
  let serverLabel = "Not interested";
  let holdBrief = false;
  let releaseBrief;
  const reply = label => ({ data: { brief: { version: 2, hasNewActivity: true, savedOutcome: { label } }, analysis: null } });
  axios.get.mockImplementation(url => {
    if (url.includes("/jobs/")) return Promise.resolve({ data: { job: { status: "queued" } } });
    if (holdBrief && url.includes("/call-briefs/")) {
      const stale = reply(serverLabel);
      return new Promise(resolve => { releaseBrief = () => resolve(stale); });
    }
    return Promise.resolve(reply(serverLabel));
  });
  axios.post.mockImplementation(async url => url.includes("/outcome")
    ? { data: { outcome: { label: "Call back" } } }
    : { data: { job: { jobId: "refresh-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /refresh call brief/i })); });
  holdBrief = true;
  await advancePolls(3);
  expect(releaseBrief).toBeDefined();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Log call back" })); });
  await act(async () => { releaseBrief(); });
  expect(screen.getByText("Outcome: Call back")).toBeTruthy();

  // A reply requested after the save is current again, for example another agent's change.
  holdBrief = false;
  serverLabel = "Sales done";
  await advancePolls(4);
  expect(screen.getByText("Outcome: Sales done")).toBeTruthy();
});

test.each(["hasNewActivity", "retryRecommended", "needsRefresh"])("keeps waiting when the newer brief is marked %s", async flag => {
  let brief = { version: 1, hasNewActivity: true };
  axios.get.mockImplementation(async url => url.includes("/jobs/")
    ? { data: { job: { status: "queued" } } }
    : { data: { brief, analysis: null } });
  axios.post.mockResolvedValue({ data: { job: { jobId: "refresh-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /refresh call brief/i })); });
  brief = { version: 2, [flag]: true };
  await advancePolls(3);
  expect(screen.getByText(/Queued—waiting for processing/)).toBeTruthy();
  brief = { version: 3 };
  await advancePolls(3);
  expect(screen.queryByText(/Queued—waiting for processing/)).toBeNull();
});

test("a failed status check shows no error when a newer fallback brief was saved", async () => {
  let brief = { version: 1, hasNewActivity: true };
  axios.get.mockImplementation(async url => {
    if (url.includes("/jobs/")) {
      brief = { version: 2, retryRecommended: true };
      throw Object.assign(new Error("Network Error"), { response: { data: { message: "job_not_found" } } });
    }
    return { data: { brief, analysis: null } };
  });
  axios.post.mockResolvedValue({ data: { job: { jobId: "refresh-job" } } });
  render(<PatientAnalysisPanel customerId="123" />);
  await openPanel();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /refresh call brief/i })); });
  await advancePolls(1);
  expect(screen.queryByText("job_not_found")).toBeNull();
  expect(screen.queryByText(/Call brief:/)).toBeNull();
});
