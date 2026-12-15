import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import "./CallingCenter.css";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const api = axios.create({ baseURL: API_BASE, withCredentials: true });
const MANAGER_STREAM_EVENT = "manager_overview_update";
const MAX_CUSTOM_RANGE_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const PRESETS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "this_week", label: "This Week" },
  { value: "last_week", label: "Last Week" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "custom", label: "Custom" },
];

function getCustomRangeError(startDate, endDate) {
  if (!startDate || !endDate) return "Select a valid start and end date.";
  const isRealDate = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    return Boolean(daysInMonth && day >= 1 && day <= daysInMonth);
  };
  if (!isRealDate(startDate) || !isRealDate(endDate)) return "Enter real calendar dates.";
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return "Select a valid start and end date.";
  }
  const inclusiveDays = Math.floor((end - start) / DAY_MS) + 1;
  if (inclusiveDays > MAX_CUSTOM_RANGE_DAYS) {
    return `Custom date range cannot exceed ${MAX_CUSTOM_RANGE_DAYS} days.`;
  }
  return "";
}

function joinApiBase(path) {
  return API_BASE ? `${API_BASE}${path}` : path;
}

function formatMinutesFromSeconds(value) {
  const minutes = Number(value || 0) / 60;
  if (!Number.isFinite(minutes)) return "0 min";
  return `${minutes.toFixed(1)} min`;
}

export default function CallingCenterManagerDashboard() {
  const EMPTY_DATA = {
    total: 0,
    answered: 0,
    missed: 0,
    avgDuration: 0,
    incoming: 0,
    outgoing: 0,
    answeredRate: 0,
    totalDuration: 0,
    waitTime: { totalSec: 0, samples: 0, avgSec: 0 },
    voicemailStats: { yes: 0, no: 0, unknown: 0 },
    recordedStats: { yes: 0, no: 0, unknown: 0 },
    topResults: [],
    statusBreakdown: [],
    directionBreakdown: [],
    byHour: [],
    deviceBreakdown: [],
    siteBreakdown: [],
    topRepeatDestinations: [],
    topRepeatSources: [],
    perAgent: [],
  };
  const [data, setData] = useState({
    ...EMPTY_DATA,
  });
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [preset, setPreset] = useState("today");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dataScope, setDataScope] = useState("sales");
  const [agentId, setAgentId] = useState("");
  const [teamLeaderId, setTeamLeaderId] = useState("");
  const [filterOptions, setFilterOptions] = useState({ agents: [], teamLeaders: [] });
  const hasSuccessfulSnapshot = Boolean(data?.generatedAt);
  const customRangeError = preset === "custom" ? getCustomRangeError(startDate, endDate) : "";
  const requestRef = useRef(null);
  const latestSnapshotRef = useRef(0);
  const streamRef = useRef(null);
  const reconnectRef = useRef(null);
  const pollRef = useRef(null);
  const retryCountRef = useRef(0);

  const getRangeParams = useCallback(() => {
    const params = { preset, agentId, teamLeaderId, dataScope };
    if (preset === "custom" && startDate && endDate) {
      params.start = `${startDate}T00:00:00.000+05:30`;
      params.end = `${endDate}T23:59:59.999+05:30`;
    }
    return params;
  }, [preset, startDate, endDate, agentId, teamLeaderId, dataScope]);

  const load = useCallback(async ({ silent = false, forceRefresh = false } = {}) => {
    if (silent && requestRef.current) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      if (!silent) setLoading(true);
      setError("");
      const params = getRangeParams();
      if (forceRefresh) params.refresh = "1";
      const { data } = await api.get("/api/zoom/calls/manager/overview", { params, signal: controller.signal });
      if (controller.signal.aborted) return;
      const snapshotTime = Date.parse(data?.generatedAt || "") || 0;
      if (snapshotTime < latestSnapshotRef.current) return;
      latestSnapshotRef.current = snapshotTime;
      setData(data || {});
      if (data?.filterOptions) setFilterOptions(data.filterOptions);
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to load manager dashboard data";
      setError(message);
      console.error("Calling center manager dashboard load failed:", message, err);
      throw err;
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }, [getRangeParams]);

  useEffect(() => {
    let disposed = false;
    setLive(false);
    latestSnapshotRef.current = 0;
    setData({ ...EMPTY_DATA });
    if (preset === "custom" && customRangeError) {
      setLoading(false);
      setError(customRangeError);
      return undefined;
    }

    const stopPolling = () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };

    const startPolling = () => {
      if (pollRef.current) return;
      pollRef.current = setInterval(() => {
        load({ silent: true }).catch(() => {});
      }, 15000);
    };

    const closeStream = () => {
      if (streamRef.current) {
        try {
          streamRef.current.close();
        } catch (_) {
          // noop
        }
        streamRef.current = null;
      }
    };

    const connectStream = () => {
      if (disposed) return;
      closeStream();
      const qp = new URLSearchParams();
      const p = getRangeParams();
      Object.entries(p).forEach(([k, v]) => {
        if (v) qp.set(k, String(v));
      });
      const query = qp.toString();
      const url = joinApiBase(`/api/zoom/calls/manager/stream${query ? `?${query}` : ""}`);
      const es = new EventSource(url, { withCredentials: true });
      streamRef.current = es;

      es.onopen = () => {
        if (disposed || streamRef.current !== es) return;
        // A connection is live only after a valid overview arrives.
      };

      es.addEventListener(MANAGER_STREAM_EVENT, (event) => {
        if (disposed || streamRef.current !== es) return;
        try {
          const payload = JSON.parse(event.data || "{}");
          const snapshotTime = Date.parse(payload?.generatedAt || "") || 0;
          if (snapshotTime < latestSnapshotRef.current) return;
          latestSnapshotRef.current = snapshotTime;
          setLive(true);
          retryCountRef.current = 0;
          stopPolling();
          setData(payload || {});
          if (payload?.filterOptions) setFilterOptions(payload.filterOptions);
          setError("");
          setLoading(false);
        } catch (_) {
          // noop
        }
      });

      es.onerror = () => {
        if (disposed || streamRef.current !== es) return;
        setLive(false);
        closeStream();
        startPolling();
        const retryMs = Math.min(30000, 1000 * 2 ** retryCountRef.current);
        retryCountRef.current += 1;
        reconnectRef.current = setTimeout(() => {
          if (!disposed) connectStream();
        }, retryMs);
      };
    };

    setLoading(true);
    load()
      .catch(() => {})
      .finally(() => connectStream());

    return () => {
      disposed = true;
      requestRef.current?.abort();
      requestRef.current = null;
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      stopPolling();
      closeStream();
    };
  }, [load, preset, startDate, endDate, customRangeError]);

  return (
    <div className="calling-center-page">
      <div className="cc-card">
        <div className="cc-head"><strong>Calling Center · Manager Dashboard</strong><button className="cc-btn" onClick={() => load({ forceRefresh: true }).catch(() => {})} disabled={loading || Boolean(customRangeError)}>Refresh{live ? " · Live" : ""}</button></div>
        <div className="cc-body">
          {error ? <div className="cc-empty" role="status" style={{ marginBottom: 12 }}>
            {error}{hasSuccessfulSnapshot ? " Showing the last successfully loaded metrics." : ""}
          </div> : null}
          {data?.syncWarning ? <div className="cc-empty" role="status" style={{ marginBottom: 12 }}>{data.syncWarning}</div> : null}
          <div className="cc-actions" style={{ marginBottom: 12 }}>
            <select aria-label="Date range preset" className="cc-search" style={{ maxWidth: 190 }} value={preset} onChange={(e) => setPreset(e.target.value)}>
              {PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            <select aria-label="Data scope" className="cc-search" style={{ maxWidth: 230 }} value={dataScope} onChange={(e) => {
              setDataScope(e.target.value);
              setAgentId("");
              setTeamLeaderId("");
              setFilterOptions({ agents: [], teamLeaders: [] });
            }}>
              <option value="sales">Only sales data</option>
              <option value="other">See other teams data</option>
            </select>
            <select aria-label="Team Leader" className="cc-search" style={{ maxWidth: 230 }} value={teamLeaderId} disabled={dataScope === "other"} onChange={(e) => { setTeamLeaderId(e.target.value); setAgentId(""); }}>
              <option value="">All Team Leaders</option>
              {filterOptions.teamLeaders.map(leader => <option key={leader.id} value={leader.id}>{leader.name}</option>)}
            </select>
            <select aria-label="Agent" className="cc-search" style={{ maxWidth: 230 }} value={agentId} disabled={dataScope === "other"} onChange={(e) => setAgentId(e.target.value)}>
              <option value="">All Agents</option>
              {filterOptions.agents.filter(agent => !teamLeaderId || agent.teamLeaderIds.includes(teamLeaderId)).map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
            </select>
            {preset === "custom" && (
              <>
                <input aria-label="Start date" className="cc-search" style={{ maxWidth: 170 }} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <input aria-label="End date" className="cc-search" style={{ maxWidth: 170 }} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </>
            )}
          </div>
          {(!error || hasSuccessfulSnapshot) && <>
          <div className={`cc-kpi ${loading ? "cc-loading-block" : ""}`} style={{ marginBottom: 14 }}>
            <div className="cc-kpi-card"><div>Total Calls</div><strong>{data.total}</strong></div>
            <div className="cc-kpi-card"><div>Answered</div><strong>{data.answered}</strong></div>
            <div className="cc-kpi-card"><div>Missed</div><strong>{data.missed}</strong></div>
            <div className="cc-kpi-card"><div>Avg Duration</div><strong>{data.avgDuration}s</strong></div>
            <div className="cc-kpi-card"><div>Incoming</div><strong>{data.incoming || 0}</strong></div>
            <div className="cc-kpi-card"><div>Outgoing</div><strong>{data.outgoing || 0}</strong></div>
            <div className="cc-kpi-card"><div>Answer Rate</div><strong>{Number(data.answeredRate || 0).toFixed(2)}%</strong></div>
            <div className="cc-kpi-card"><div>Total Talk Time</div><strong>{Math.round(Number(data.totalDuration || 0) / 60)}m</strong></div>
            <div className="cc-kpi-card"><div>Avg Wait Time</div><strong>{Number(data.waitTime?.avgSec || 0)}s</strong></div>
            <div className="cc-kpi-card"><div>Voicemail Y/N</div><strong>{Number(data.voicemailStats?.yes || 0)}/{Number(data.voicemailStats?.no || 0)}</strong></div>
            <div className="cc-kpi-card"><div>Recorded Y/N</div><strong>{Number(data.recordedStats?.yes || 0)}/{Number(data.recordedStats?.no || 0)}</strong></div>
          </div>
          <div className={loading ? "cc-loading-block" : ""}>
          <table className="cc-table">
            <thead><tr><th>Agent</th><th>Calls</th><th>Answered</th><th>Missed</th><th>In</th><th>Out</th><th>Avg Dur</th><th>Answer %</th><th>Duration</th></tr></thead>
            <tbody>
              {(data.perAgent || []).map((a) => (
                <tr key={a.agentId}><td>{a.agentName || a.agentId}</td><td>{a.calls}</td><td>{a.answered}</td><td>{a.missed}</td><td>{a.incoming || 0}</td><td>{a.outgoing || 0}</td><td>{a.avgDuration || 0}s</td><td>{Number(a.answerRate || 0).toFixed(2)}%</td><td>{formatMinutesFromSeconds(a.duration)}</td></tr>
              ))}
              {!loading && !(data.perAgent || []).length && <tr><td colSpan={9}>No calls found for the selected filters.</td></tr>}
            </tbody>
          </table>
          </div>

          <div className={`cc-analytics-grid ${loading ? "cc-loading-block" : ""}`} style={{ marginTop: 14 }}>
            <div className="cc-card cc-inner-card">
              <div className="cc-head"><strong>Call Results</strong></div>
              <div className="cc-body">
                <table className="cc-table">
                  <thead><tr><th>Result</th><th>Count</th></tr></thead>
                  <tbody>{(data.topResults || []).map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td></tr>)}{!loading && !(data.topResults || []).length && <tr><td colSpan={2}>No calls found.</td></tr>}</tbody>
                </table>
              </div>
            </div>
            <div className="cc-card cc-inner-card">
              <div className="cc-head"><strong>Status Breakdown</strong></div>
              <div className="cc-body">
                <table className="cc-table">
                  <thead><tr><th>Status</th><th>Count</th></tr></thead>
                  <tbody>{(data.statusBreakdown || []).map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td></tr>)}{!loading && !(data.statusBreakdown || []).length && <tr><td colSpan={2}>No calls found.</td></tr>}</tbody>
                </table>
              </div>
            </div>
            <div className="cc-card cc-inner-card">
              <div className="cc-head"><strong>Hourly Pattern</strong></div>
              <div className="cc-body">
                <table className="cc-table">
                  <thead><tr><th>Hour</th><th>Calls</th><th>Answered</th><th>Missed</th></tr></thead>
                  <tbody>{(data.byHour || []).filter((x) => x.calls > 0).map((r) => <tr key={r.hour}><td>{String(r.hour).padStart(2, "0")}:00</td><td>{r.calls}</td><td>{r.answered}</td><td>{r.missed}</td></tr>)}{!loading && !(data.byHour || []).some((r) => r.calls > 0) && <tr><td colSpan={4}>No calls found.</td></tr>}</tbody>
                </table>
              </div>
            </div>
            <div className="cc-card cc-inner-card">
              <div className="cc-head"><strong>Device & Site Usage</strong></div>
              <div className="cc-body">
                <div className="cc-mini-title">Devices</div>
                <table className="cc-table" style={{ marginBottom: 10 }}>
                  <thead><tr><th>Device</th><th>Count</th></tr></thead>
                  <tbody>{(data.deviceBreakdown || []).map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td></tr>)}{!loading && !(data.deviceBreakdown || []).length && <tr><td colSpan={2}>No calls found.</td></tr>}</tbody>
                </table>
                <div className="cc-mini-title">Sites</div>
                <table className="cc-table">
                  <thead><tr><th>Site</th><th>Count</th></tr></thead>
                  <tbody>{(data.siteBreakdown || []).map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td></tr>)}{!loading && !(data.siteBreakdown || []).length && <tr><td colSpan={2}>No calls found.</td></tr>}</tbody>
                </table>
              </div>
            </div>
            <div className="cc-card cc-inner-card">
              <div className="cc-head"><strong>Top Repeat Destinations</strong></div>
              <div className="cc-body">
                <table className="cc-table">
                  <thead><tr><th>Phone</th><th>Calls</th></tr></thead>
                  <tbody>{(data.topRepeatDestinations || []).map((r) => <tr key={r.phone}><td>{r.phone}</td><td>{r.count}</td></tr>)}{!loading && !(data.topRepeatDestinations || []).length && <tr><td colSpan={2}>No calls found.</td></tr>}</tbody>
                </table>
              </div>
            </div>
            <div className="cc-card cc-inner-card">
              <div className="cc-head"><strong>Top Repeat Sources</strong></div>
              <div className="cc-body">
                <table className="cc-table">
                  <thead><tr><th>Phone</th><th>Calls</th></tr></thead>
                  <tbody>{(data.topRepeatSources || []).map((r) => <tr key={r.phone}><td>{r.phone}</td><td>{r.count}</td></tr>)}{!loading && !(data.topRepeatSources || []).length && <tr><td colSpan={2}>No calls found.</td></tr>}</tbody>
                </table>
              </div>
            </div>
          </div>
          </>}
        </div>
      </div>
    </div>
  );
}
