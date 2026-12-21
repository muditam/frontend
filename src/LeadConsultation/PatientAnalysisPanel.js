import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import axios from "axios";
import CallBriefCard from "./CallBriefCard";
import ShipmentHistory from "./ShipmentHistory";
import { getMissingCallDetails, getPatientAge, leadToCallDetails } from "./missingCallDetails";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const api = axios.create({ baseURL: API_BASE, withCredentials: true, timeout: 20000 });
const FEATURE_ENABLED = String(process.env.REACT_APP_PATIENT_ANALYSIS_ENABLED || "false") === "true";

const POLL_LIMIT_MS = 5 * 60 * 1000;
const FOREGROUND_LIMIT_MS = 30 * 1000;
const SAVED_CHECK_EVERY_POLLS = 3;
const pendingJob = job => job && ["queued", "waiting", "prioritized", "paused", "waiting-children", "delayed", "active", "summarizing", "requesting"].includes(job.status);
function waitForPoll(signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { window.clearTimeout(timer); reject(new Error("Polling cancelled")); };
    const timer = window.setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, 3000);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function stripEvidence(value) {
  return String(value || "")
    .replace(/\s*[—-]\s*source:\s*.*$/i, "")
    .trim();
}

function timelineKey(event) {
  const text = String(event?.event || "").toLowerCase();
  const quotedMessage = text.match(/["']([^"']+)["']/)?.[1];
  const eventText = quotedMessage || text.replace(/\b(second|duplicate|inbound|outbound)\b/g, "").replace(/\s+/g, " ").trim();
  return `${event?.date || ""}|${event?.sourceType || ""}|${eventText}`;
}

function uniqueTimeline(events) {
  const seen = new Set();
  return (Array.isArray(events) ? events : [])
    .filter((event) => {
      const key = timelineKey(event);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
}

function SectionCard({ title, children, tone = "default" }) {
  const colors = tone === "attention"
    ? { backgroundColor: "#fff8e1", borderColor: "#ffe082" }
    : { backgroundColor: "#fff", borderColor: "#e5e7eb" };
  return (
    <Box sx={{ border: "1px solid", borderRadius: 2, p: 2, ...colors }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.75 }}>{title}</Typography>
      {children}
    </Box>
  );
}

function TextList({ items }) {
  if (!Array.isArray(items) || !items.length) return null;
  return (
    <List dense disablePadding sx={{ pl: 2, listStyleType: "disc" }}>
      {items.map((item, index) => (
        <ListItem key={index} disableGutters sx={{ display: "list-item", py: 0.25 }}>
          <ListItemText primary={stripEvidence(item)} primaryTypographyProps={{ variant: "body2" }} />
        </ListItem>
      ))}
    </List>
  );
}

function SummaryView({ analysis, pending = false }) {
  const summary = analysis?.summary;
  if (!summary && pending) return null;
  if (!summary) return <Alert severity="info">No stored analysis exists for this patient yet.</Alert>;
  const timeline = uniqueTimeline(summary.timeline);
  const actionItems = [
    ...(summary.unresolvedItems || []),
    ...(summary.upcomingFollowups || []),
    ...(summary.commitments || []),
  ];
  const coverage = analysis?.sourceSnapshot?.coverage || {};
  const coverageItems = [
    { label: "Profile & consultation", available: true },
    { label: "WhatsApp chats", available: Number(coverage.messagesReturned || 0) > 0 },
    { label: "Orders", available: Number(coverage.ordersReturned || 0) > 0 },
    { label: "Call recordings", available: Number(coverage.callsReturned || 0) > 0 },
  ];
  const warnings = [...(summary.dataCoverage?.warnings || []), ...(analysis.warnings || [])];
  return (
    <Stack spacing={1.5}>
      <SectionCard title="Overall patient summary">
        <Typography variant="body2" sx={{ lineHeight: 1.65 }}>{summary.overallSummary || summary.patientSnapshot}</Typography>
      </SectionCard>

      <SectionCard title="Patient profile">
        <Typography variant="body2" sx={{ mb: 1 }}>{summary.patientSnapshot}</Typography>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Chip label={summary.currentStage || "Stage unavailable"} color="primary" variant="outlined" size="small" />
          <Chip
            label={`Patient language: ${summary.communicationLanguage?.primary || "Unknown"}`}
            color={summary.communicationLanguage?.confidence === "high" ? "success" : "default"}
            variant="outlined"
            size="small"
          />
        </Stack>
      </SectionCard>

      {actionItems.length > 0 && (
        <SectionCard title="Needs attention" tone="attention"><TextList items={actionItems} /></SectionCard>
      )}

      <SectionCard title="Call summary">
        <Typography variant="body2">{summary.callSummary || "No call conversations found."}</Typography>
      </SectionCard>

      <SectionCard title="WhatsApp summary">
        <Typography variant="body2">{summary.whatsappSummary || "No WhatsApp conversations found."}</Typography>
      </SectionCard>

      <SectionCard title="Consultation summary">
        <Typography variant="body2">{summary.consultationSummary || "No consultation summary available."}</Typography>
      </SectionCard>

      <SectionCard title="Order summary">
        <Typography variant="body2">{summary.orderHistory}</Typography>
      </SectionCard>

      <SectionCard title="Main timeline">
        {timeline.length ? (
          <Stack spacing={1.25}>
            {timeline.map((event, index) => (
              <Box key={`${timelineKey(event)}-${index}`} sx={{ borderLeft: "3px solid #1976d2", pl: 1.5 }}>
                <Typography variant="caption" color="text.secondary">{formatDate(event.date)}</Typography>
                <Typography variant="body2">{event.event}</Typography>
              </Box>
            ))}
          </Stack>
        ) : <Typography variant="body2" color="text.secondary">No dated activity found.</Typography>}
      </SectionCard>

      {summary.risks?.length > 0 && (
        <SectionCard title="Risks to monitor" tone="attention"><TextList items={summary.risks} /></SectionCard>
      )}

      <SectionCard title="Data availability">
        <Stack direction="row" gap={1} flexWrap="wrap">
          {coverageItems.map((item) => (
            <Chip
              key={item.label}
              size="small"
              label={`${item.label}: ${item.available ? "Available" : "Not found"}`}
              color={item.available ? "success" : "default"}
              variant={item.available ? "filled" : "outlined"}
            />
          ))}
        </Stack>
      </SectionCard>

      <Accordion disableGutters elevation={0} sx={{ border: "1px solid #e5e7eb", borderRadius: "8px !important" }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle2">Data gaps and technical evidence</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Typography variant="subtitle2">Missing data</Typography>
          <TextList items={summary.dataCoverage?.missing} />
          {warnings.length > 0 && <><Typography variant="subtitle2" sx={{ mt: 1 }}>Coverage warnings</Typography><TextList items={warnings} /></>}
          <Divider sx={{ my: 1.5 }} />
          <Typography variant="subtitle2">Source references</Typography>
          <List dense disablePadding>
            {(summary.timeline || []).map((event, index) => (
              <ListItem key={`${event.sourceType}-${event.sourceId}-${index}`} disableGutters>
                <ListItemText
                  primary={event.event}
                  secondary={`${formatDate(event.date)} · ${event.sourceType}:${event.sourceId}`}
                  primaryTypographyProps={{ variant: "body2" }}
                />
              </ListItem>
            ))}
          </List>
        </AccordionDetails>
      </Accordion>

      <Typography variant="caption" color="text.secondary">
        Summary version {analysis.version} · generated {formatDate(analysis.generatedAt)}
      </Typography>
    </Stack>
  );
}

// The same rule as the LMS (requireAnyPermission): the permission under either menu, or an admin role.
const mayUseBrief = user => {
  const role = String(user?.role || "").trim().toLowerCase().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
  return ["admin", "super-admin", "superadmin", "developer"].includes(role)
    || user?.permissions?.menubar?.["ai-brief"] === true || user?.permissions?.navbar?.["ai-brief"] === true;
};

export default function PatientAnalysisPanel({ customerId, patientId: explicitPatientId, inline = false }) {
  const [open, setOpen] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [jobs, setJobs] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [brief, setBrief] = useState(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [missingDetailsOpen, setMissingDetailsOpen] = useState(false);
  const [missingDetails, setMissingDetails] = useState(null);
  const [missingDetailsLoading, setMissingDetailsLoading] = useState(false);
  const [missingDetailsError, setMissingDetailsError] = useState("");
  const [askedMissingDetails, setAskedMissingDetails] = useState({});
  const missingDetailsController = useRef(null);
  const [pipeline, setPipeline] = useState({});
  const pipelineRef = useRef({});
  const [watchExpired, setWatchExpired] = useState(false);
  const receivePipeline = useCallback((kind, value) => {
    pipelineRef.current = { ...pipelineRef.current, [kind]: value };
    setPipeline(pipelineRef.current);
  }, []);
  const controllers = useRef(new Set());
  const running = useRef({});
  // Automatic generation is only allowed as a direct result of opening the panel. Keep
  // attempted output keys for this mounted panel so repeated opens cannot submit the same job.
  const automaticAttempts = useRef(new Set());
  const patientId = explicitPatientId || (customerId ? `customer:${customerId}` : "");
  const detailsRecordId = customerId || patientId.split(":").slice(1).join(":");
  const currentPatient = useRef(patientId);
  currentPatient.current = patientId;
  const lastSave = useRef({ count: 0 });

  const stopPolling = useCallback(() => {
    controllers.current.forEach(controller => controller.abort());
    controllers.current.clear();
    running.current = {};
  }, []);

  const loadCurrent = useCallback(async (signal) => {
    if (!patientId) return;
    const { data } = await api.get(`/api/v1/patients/${encodeURIComponent(patientId)}/analysis`, { signal });
    if (!signal?.aborted && currentPatient.current === patientId) {
      setAnalysis(data?.analysis || null);
      receivePipeline("analysis", data?.pipelineStatus);
    }
    return data?.analysis || null;
  }, [patientId, receivePipeline]);

  const loadBrief = useCallback(async (signal) => {
    if (!patientId) return;
    const savesBefore = lastSave.current.count;
    const { data } = await api.get(`/api/call-briefs/${encodeURIComponent(patientId)}`, { signal });
    let next = data?.brief || null;
    // An outcome saved while this request was in flight is newer than the reply.
    const save = lastSave.current;
    if (next && save.count > savesBefore && save.patientId === patientId && save.version === next.version) {
      next = { ...next, savedOutcome: save.outcome };
    }
    if (!signal?.aborted && currentPatient.current === patientId) {
      setBrief(next);
      receivePipeline("brief", data?.pipelineStatus);
    }
    return next;
  }, [patientId, receivePipeline]);

  useEffect(() => {
    missingDetailsController.current?.abort();
    missingDetailsController.current = null;
    setMissingDetailsOpen(false);
    setMissingDetails(null);
    setMissingDetailsLoading(false);
    setMissingDetailsError("");
    setAskedMissingDetails({});
    stopPolling();
    setOpen(false);
    pipelineRef.current = {};
    setPipeline({});
    setAnalysis(null);
    setBrief(null);
    setJobs({});
    setLoading(false);
    setBriefLoading(false);
    setError("");
    return stopPolling;
  }, [patientId, stopPolling]);

  const handleClose = () => {
    missingDetailsController.current?.abort();
    missingDetailsController.current = null;
    setMissingDetailsOpen(false);
    setAskedMissingDetails({});
    stopPolling();
    setLoading(false);
    setBriefLoading(false);
    setJobs({});
    setOpen(false);
  };

  const closeMissingDetails = () => {
    missingDetailsController.current?.abort();
    missingDetailsController.current = null;
    setMissingDetailsOpen(false);
  };

  const toggleAskedMissingDetail = (section, label) => {
    const key = `${section}:${label}`;
    setAskedMissingDetails(current => ({ ...current, [key]: !current[key] }));
  };

  const openMissingDetails = async () => {
    if (missingDetailsOpen) {
      closeMissingDetails();
      return;
    }
    missingDetailsController.current?.abort();
    const controller = new AbortController();
    missingDetailsController.current = controller;
    setMissingDetailsOpen(true);
    setMissingDetailsLoading(true);
    setMissingDetailsError("");
    setMissingDetails(null);
    try {
      const requests = [api.get("/api/consultation-details", { params: { customerId: detailsRecordId }, signal: controller.signal })];
      if (patientId.startsWith("lead:")) {
        requests.push(api.get(`/api/leads/${encodeURIComponent(detailsRecordId)}`, { signal: controller.signal }));
      }
      const [consultationResult, leadResult] = await Promise.allSettled(requests);
      if (consultationResult.status === "rejected") throw consultationResult.reason;
      if (!controller.signal.aborted && currentPatient.current === patientId) {
        const records = Array.isArray(consultationResult.value.data) ? consultationResult.value.data : [];
        const leadDetails = leadResult?.status === "fulfilled" ? leadToCallDetails(leadResult.value.data) : null;
        setMissingDetails(getMissingCallDetails(leadDetails ? [...records, leadDetails] : records));
      }
    } catch (requestError) {
      if (!controller.signal.aborted) setMissingDetailsError("Could not load the saved form details. Please try again.");
    } finally {
      if (missingDetailsController.current === controller) {
        missingDetailsController.current = null;
        setMissingDetailsLoading(false);
      }
    }
  };

  const handleOpen = async () => {
    stopPolling();
    setLoading(false);
    setBriefLoading(false);
    setJobs({});
    setWatchExpired(false);
    setOpen(true);
    setError("");
    const controller = new AbortController();
    controllers.current.add(controller);
    const [analysisResult, briefResult] = await Promise.allSettled([loadCurrent(controller.signal), loadBrief(controller.signal)]);
    controllers.current.delete(controller);
    if (controller.signal.aborted) return;
    if (briefResult.status === "rejected") {
      const requestError = briefResult.reason;
      setError(requestError?.response?.data?.message || "Call brief service is unavailable locally");
    } else if (analysisResult.status === "rejected") {
      const requestError = analysisResult.reason;
      setError(requestError?.response?.data?.message || "Source history is unavailable");
    }

    // Opening Patient call brief is the only automatic trigger. A current saved result is
    // read-only; generate only a missing output or refresh a stale/retryable brief.
    const triggerIfNeeded = (kind, saved, shouldRefresh = false) => {
      const status = pipelineRef.current[kind]?.status;
      if (status !== "ready" || (saved && !shouldRefresh)) return;
      const identity = saved
        ? `${saved.version || saved.generatedAt || "saved"}:${saved.fallbackReason || "new-activity"}`
        : "missing";
      const attemptKey = `${patientId}:${kind}:${identity}`;
      if (automaticAttempts.current.has(attemptKey)) return;
      automaticAttempts.current.add(attemptKey);
      void runGeneration(kind, saved);
    };

    if (analysisResult.status === "fulfilled") {
      triggerIfNeeded("analysis", analysisResult.value);
    }
    if (briefResult.status === "fulfilled") {
      const savedBrief = briefResult.value;
      triggerIfNeeded("brief", savedBrief,
        savedBrief?.retryRecommended === true
        || savedBrief?.hasNewActivity === true
        || savedBrief?.needsRefresh === true);
    }
  };

  async function runGeneration(kind, previousOverride) {
    if (running.current[kind]) return;
    const controller = new AbortController();
    const { signal } = controller;
    running.current[kind] = controller;
    controllers.current.add(controller);
    const isBrief = kind === "brief";
    const setBusy = isBrief ? setBriefLoading : setLoading;
    const load = isBrief ? loadBrief : loadCurrent;
    const previous = previousOverride === undefined ? (isBrief ? brief : analysis) : previousOverride;
    const base = isBrief ? `/api/call-briefs/${encodeURIComponent(patientId)}`
      : `/api/v1/patients/${encodeURIComponent(patientId)}/analysis`;
    const existingJobId = pendingJob(jobs[kind]) ? jobs[kind].jobId : null;
    const updateJob = patch => setJobs(current => ({ ...current, [kind]: { ...current[kind], ...patch } }));
    const isNewResult = saved => Boolean(saved) && (!previous || saved.version !== previous.version || saved.generatedAt !== previous.generatedAt);
    // A newer result can still be a fallback or miss recent activity. It is shown, but only an
    // up-to-date one may end the wait for this job.
    const isFinalResult = saved => isNewResult(saved) && !saved.hasNewActivity && !saved.retryRecommended && !saved.needsRefresh;
    updateJob({ jobId: existingJobId, status: existingJobId ? "queued" : "requesting", background: false, paused: false });
    setBusy(true);
    setError("");
    const foregroundTimer = window.setTimeout(() => {
      if (!signal.aborted) { setBusy(false); updateJob({ background: true }); }
    }, FOREGROUND_LIMIT_MS);
    try {
      const { data } = existingJobId ? { data: { job: { jobId: existingJobId } } } : await api.post(isBrief ? `${base}/refresh` : base, undefined, { signal });
      if (signal.aborted) return;
      if (data?.status === "waiting_for_transcript") {
        receivePipeline(kind, data.pipelineStatus);
        updateJob({ status: "waiting_for_transcript" });
        return;
      }
      if (data?.status === "unchanged" || data?.status === "completed") {
        await load(signal);
        updateJob({ status: "completed" });
        return;
      }
      const jobId = data?.job?.jobId;
      if (!jobId) throw new Error("Generation job was not created. Please try again.");
      updateJob({ jobId, status: "queued" });
      const deadline = Date.now() + POLL_LIMIT_MS;
      let polls = 0;
      while (!signal.aborted && Date.now() < deadline) {
        const response = await api.get(`${base}/jobs/${encodeURIComponent(jobId)}`, { signal });
        if (signal.aborted) return;
        const currentJob = response.data?.job;
        const state = currentJob?.status || currentJob?.state;
        if (!state) throw new Error("Unable to read generation progress. Close and reopen this panel to check the saved result.");
        updateJob({ ...currentJob, jobId, status: state });
        if (state === "completed") {
          if (currentJob.result?.status === "waiting_for_transcript") receivePipeline(kind, currentJob.result.pipelineStatus);
          const saved = await load(signal);
          if (currentJob.result?.status !== "waiting_for_transcript" && !saved) {
            throw new Error("The job finished without a saved result. Please try refreshing again.");
          }
          return;
        }
        if (state === "failed") throw new Error(currentJob?.errorMessage || currentJob?.failedReason || "Generation failed");
        // The result can be saved while this job still reads as pending, for example when another
        // run produced it and this one is waiting to retry. A failed check is retried later.
        if (++polls % SAVED_CHECK_EVERY_POLLS === 0) {
          const saved = await load(signal).catch(() => null);
          if (signal.aborted) return;
          if (isFinalResult(saved)) { updateJob({ status: "completed" }); return; }
        }
        await waitForPoll(signal);
      }
      if (!signal.aborted) updateJob({ background: true, paused: true });
    } catch (requestError) {
      if (signal.aborted) return;
      // A job can finish after its status request fails, or be pruned from Redis. Check the saved
      // result before reporting an error, but don't mistake an unchanged old card for success.
      // Any newer card counts here, flagged or not: checking stops either way, so an error beside
      // a freshly saved fallback card would only mislead.
      try {
        const saved = await load(signal);
        if (isNewResult(saved)) { updateJob({ status: "completed" }); return; }
      } catch (_) { /* Keep the original error if reading the saved result also fails. */ }
      if (!signal.aborted) {
        updateJob({ status: "failed" });
        setError(requestError?.response?.data?.message || requestError.message || "Unable to check generation progress");
      }
    } finally {
      window.clearTimeout(foregroundTimer);
      controllers.current.delete(controller);
      if (running.current[kind] === controller) {
        delete running.current[kind];
        setBusy(false);
      }
    }
  }


  // Saved outputs stay visible. Read-only checks never start generation and stop on close,
  // customer changes, or after ten minutes; requests cannot overlap each other.
  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const activeControllers = controllers.current;
    activeControllers.add(controller);
    const deadline = Date.now() + 10 * 60_000;
    let timer;
    const tick = async () => {
      if (controller.signal.aborted) return;
      const needsUpdate = Object.values(pipelineRef.current).some(value => ["pending", "retrying", "updating"].includes(value?.status));
      if (Date.now() >= deadline) { if (needsUpdate) setWatchExpired(true); return; }
      if (needsUpdate) await Promise.allSettled([loadCurrent(controller.signal), loadBrief(controller.signal)]);
      if (!controller.signal.aborted) timer = setTimeout(tick, 15000);
    };
    timer = setTimeout(tick, 15000);
    return () => { clearTimeout(timer); controller.abort(); activeControllers.delete(controller); };
  }, [open, patientId, loadCurrent, loadBrief]);

  const refreshBrief = () => runGeneration("brief");
  const handleAnalyse = () => runGeneration("analysis");

  const saveOutcome = async (outcome) => {
    setError("");
    try {
      const { data } = await api.post(`/api/call-briefs/${encodeURIComponent(patientId)}/outcome`, { ...outcome, briefVersion: brief?.version });
      lastSave.current = { count: lastSave.current.count + 1, patientId, version: brief?.version, outcome: data.outcome };
      setBrief(current => current && current.version === brief?.version ? { ...current, savedOutcome: data.outcome } : current);
      return data.outcome;
    } catch (requestError) {
      const message = requestError?.response?.data?.message || "Unable to save outcome";
      setError(message);
      throw new Error(message);
    }
  };

  const states = Object.values(pipeline);
  const waitingForTranscript = states.some(value => value?.pendingCount > 0);
  const retryingTranscript = states.some(value => value?.status === "retrying");
  const updatingOutputs = !waitingForTranscript && states.some(value => value?.status === "updating");
  const briefHasNewActivity = !brief || brief.retryRecommended === true || brief.hasNewActivity === true || brief.needsRefresh === true || pipeline.brief?.status === "updating";
  const analysisHasNewActivity = !analysis || pipeline.analysis?.status === "updating";
  const missingDetailItems = missingDetails
    ? [
      ...(getPatientAge(brief?.patient) ? [] : [{ section: "profile", label: "Age" }]),
      ...Object.entries(missingDetails).flatMap(([section, fields]) => fields.map(label => ({ section, label }))),
    ]
    : [];

  let canUseBrief = false;
  try {
    const user = JSON.parse(sessionStorage.getItem("user") || "{}");
    canUseBrief = mayUseBrief(user);
  } catch {
    // Missing or invalid session data must not expose the feature.
  }
  if (!FEATURE_ENABLED || !patientId || !canUseBrief) return null;

  return (
    <>
      <Box sx={{ display: "flex", justifyContent: "flex-end", mb: inline ? 0 : 2 }}>
        <Button variant="outlined" startIcon={<AutoAwesomeIcon />} onClick={handleOpen}>
          Patient call brief
        </Button>
      </Box>
      <Dialog
        open={open}
        onClose={handleClose}
        fullWidth
        maxWidth={false}
        PaperProps={{ sx: {
          width: missingDetailsOpen ? "min(1320px, calc(100vw - 48px))" : "min(900px, calc(100vw - 48px))",
          maxWidth: "none",
          transition: theme => theme.transitions.create("width", { duration: theme.transitions.duration.shorter }),
        } }}
      >
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 1.5, flexWrap: "wrap" }}>
            <Typography component="span" variant="h6" sx={{ fontWeight: 700 }}>Patient call brief</Typography>
            {brief?.generatedAt && (
              <Typography component="span" variant="caption" color="text.secondary">
                Call brief last updated {formatDate(brief.generatedAt)}
              </Typography>
            )}
          </Box>
          {Object.entries(jobs).filter(([, job]) => pendingJob(job)).map(([kind, job]) => <Chip key={kind} size="small" label={`${kind === "analysis" ? "Source history" : "Call brief"}: ${["active", "summarizing"].includes(job.status) ? "generating" : "queued"}`} />)}
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0, overflow: "hidden" }}>
          <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: "stretch", maxHeight: "calc(100vh - 160px)" }}>
          <Box sx={{ flex: "1 1 auto", minWidth: 0, overflowY: "auto", p: 3 }}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            {(waitingForTranscript || updatingOutputs) && <Alert severity={retryingTranscript ? "warning" : "info"}>
              {waitingForTranscript
                ? retryingTranscript
                  ? "Zoom’s transcript is not available yet. We’ll retry automatically. The source history and call brief will update once it arrives."
                  : "New call detected. Zoom’s transcript is still processing. The source history and call brief will update automatically when it is available."
                : "New call information is ready. The source history and call brief are waiting for their background update."}
              {(brief || analysis) && " Any saved content below may not include the latest call."}
              {watchExpired && " Automatic checks in this panel have paused. Close and reopen it to check again; processing continues in the background."}
            </Alert>}
            {brief ? (
              <CallBriefCard
                brief={brief}
                onLog={saveOutcome}
                onRefresh={refreshBrief}
                onViewMissingDetails={openMissingDetails}
                missingDetailsOpen={missingDetailsOpen}
              />
            ) : (
              <Alert severity="info">{waitingForTranscript ? "The first call brief will be prepared after Zoom’s transcript arrives." : pendingJob(jobs.brief) ? "Your call brief request is in progress." : "No call brief exists yet. Prepare one to get the next best action."}</Alert>
            )}
            {Object.entries(jobs).filter(([, job]) => pendingJob(job)).map(([kind, job]) => (
              <Alert key={kind} severity="info" icon={["active", "summarizing", "requesting"].includes(job.status) && !job.background ? <CircularProgress size={20} /> : undefined}>
                {kind === "analysis" ? "Source history" : "Call brief"}: {job.status === "requesting" ? "Submitting request…" : ["active", "summarizing"].includes(job.status) ? "Generating from available patient information." : job.status === "delayed" ? "Waiting for a scheduled retry." : "Queued—waiting for processing."}
                {job.background && " Still processing in the background. You can close this panel; your request is not cancelled."}
                {job.paused ? <> Automatic checks have paused. <Button size="small" onClick={() => runGeneration(kind)}>Check status</Button></> : " This panel will update when the result is ready."}
              </Alert>
            ))}
            <Accordion disableGutters elevation={0} sx={{ border: 0, "&:before": { display: "none" } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="caption" color="text.secondary">View source history (optional)</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={1.5}>
                  <SummaryView analysis={analysis} pending={pendingJob(jobs.analysis)} />
                  <ShipmentHistory
                    shipments={brief?.shipments || []}
                    orderFacts={(brief?.glance || []).filter(fact => /^order\b/i.test(String(fact.source || "").trim()))}
                  />
                  <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                    <Button size="small" onClick={handleAnalyse} disabled={!analysisHasNewActivity || loading || waitingForTranscript || (pendingJob(jobs.analysis) && !jobs.analysis.paused)}>
                      {analysis ? "Refresh source history" : "Prepare source history"}
                    </Button>
                  </Box>
                </Stack>
              </AccordionDetails>
            </Accordion>
          </Stack>
          </Box>
          {missingDetailsOpen && (
            <Box
              component="aside"
              id="missing-call-details-panel"
              role="region"
              aria-labelledby="missing-call-details-title"
              sx={{
                flex: { xs: "0 0 auto", md: "0 0 410px" },
                width: { xs: "100%", md: 410 },
                maxWidth: { xs: "none", md: "44%" },
                borderLeft: { xs: 0, md: "1px solid" },
                borderTop: { xs: "1px solid", md: 0 },
                borderColor: "divider",
                bgcolor: "#fafbfc",
                overflowY: "auto",
              }}
            >
              <Box sx={{ position: "sticky", top: 0, zIndex: 1, bgcolor: "#fafbfc", borderBottom: "1px solid", borderColor: "divider", px: 2.5, py: 1.75, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
                <Box>
                  <Typography id="missing-call-details-title" variant="h6" sx={{ fontWeight: 700 }}>Missing patient details</Typography>
                </Box>
                <Button size="small" onClick={closeMissingDetails}>Close</Button>
              </Box>
              <Box sx={{ p: 2.5 }}>
                {missingDetailsLoading ? (
                  <Stack alignItems="center" spacing={1.5} sx={{ py: 6 }}>
                    <CircularProgress size={28} aria-label="Loading missing details" />
                    <Typography variant="body2" color="text.secondary">Checking saved patient information…</Typography>
                  </Stack>
                ) :
                  missingDetailsError ? <Alert severity="error">{missingDetailsError}</Alert> :
                    missingDetails && <Stack spacing={2.5}>
                      {missingDetailItems.length ? (
                        <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
                            <List dense disablePadding aria-label="Missing fields">
                              {missingDetailItems.map(({ section, label }, index) => (
                                <ListItem
                                  key={`${section}:${label}`}
                                  component="label"
                                  sx={{ px: 1.25, py: 0.5, gap: 0.25, cursor: "pointer", borderBottom: index < missingDetailItems.length - 1 ? "1px solid" : 0, borderColor: "divider", bgcolor: askedMissingDetails[`${section}:${label}`] ? "#f1f8f4" : "background.paper", transition: "background-color 120ms ease" }}
                                >
                                  <Checkbox
                                    size="small"
                                    color="success"
                                    checked={Boolean(askedMissingDetails[`${section}:${label}`])}
                                    onChange={() => toggleAskedMissingDetail(section, label)}
                                    inputProps={{ "aria-label": `Asked ${label}` }}
                                  />
                                  <ListItemText
                                    primary={label}
                                    secondary={askedMissingDetails[`${section}:${label}`] ? "Asked during this call" : undefined}
                                    primaryTypographyProps={{ variant: "body2", fontWeight: 500, sx: { textDecoration: askedMissingDetails[`${section}:${label}`] ? "line-through" : "none", color: askedMissingDetails[`${section}:${label}`] ? "text.secondary" : "text.primary" } }}
                                    secondaryTypographyProps={{ variant: "caption", color: "success.main" }}
                                  />
                                </ListItem>
                              ))}
                            </List>
                        </Box>
                      ) : (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ color: "success.main", bgcolor: "#f6fbf7", borderRadius: 2, p: 2 }}>
                          <CheckCircleOutlineIcon fontSize="small" />
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>All details recorded</Typography>
                        </Stack>
                      )}
                    </Stack>}
              </Box>
            </Box>
          )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Close</Button>
          <Button variant="contained" onClick={refreshBrief} disabled={!briefHasNewActivity || briefLoading || loading || waitingForTranscript || (pendingJob(jobs.brief) && !jobs.brief.paused)}>
            {briefLoading ? "Preparing…" : brief ? "Refresh call brief" : "Prepare call brief"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
