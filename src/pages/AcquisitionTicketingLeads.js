import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import dayjs from "dayjs";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";

const api = axios.create({ baseURL: (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, ""), withCredentials: true });
const editableStatuses = ["pending_lms", "active", "contacted", "converted", "not_interested", "no_response", "closed"];

function currentUser() { return JSON.parse(sessionStorage.getItem("user") || "{}"); }
function role() { return String(currentUser()?.role || "").trim().toLowerCase(); }
function hasAcquisitionLeadsPermission() {
  const user = currentUser();
  return user?.permissions?.menubar?.acquisitionLeads === true;
}
// Mirrors the backend: assigning stays with administrators and managers, while
// access comes from the acquisitionLeads permission rather than a job title.
function isAdmin() { return ["admin", "super admin", "superadmin", "manager"].includes(role()); }
function canAccess() { return isAdmin() || hasAcquisitionLeadsPermission(); }

function formatMoney(value, currency = "INR") {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "-";
  return `${currency} ${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function addressState(address = {}) {
  return address.province || address.state || address.city || "-";
}

function displayedOrderReference(lead = {}) {
  return String(lead.order?.orderName || lead.references?.orderSourceId || "");
}

function statusAfterExpertAssignment(value) {
  const current = String(value || "pending_lms");
  return current === "pending_lms" ? "active" : current;
}

export default function AcquisitionTicketingLeads() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [agents, setAgents] = useState([]);
  const [agentsLoaded, setAgentsLoaded] = useState(false);
  const [assignments, setAssignments] = useState({});
  const [savingRow, setSavingRow] = useState(null);
  const [handoffFailures, setHandoffFailures] = useState({});
  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/api/ticketing-integration/acquisition-leads");
      setItems(response.data?.items || []);
      setError(response.data?.warning || "");
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not load Acquisition leads.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canAccess()) load();
    else setLoading(false);
  }, [load]);

  useEffect(() => {
    if (!isAdmin()) return;
    setAgentsLoaded(false);
    api.get("/api/ticketing-integration/acquisition-leads/agents")
      .then((response) => setAgents(response.data?.items || []))
      .catch(() => setError("Could not load Sales Agents."))
      .finally(() => setAgentsLoaded(true));
  }, []);

  const updateStatus = async (lead, status) => {
    const previous = items;
    setItems((rows) => rows.map((row) => row.id === lead.id ? { ...row, status } : row));
    try {
      await api.patch(`/api/ticketing-integration/acquisition-leads/${lead.id}`, { status });
    } catch (requestError) {
      setItems(previous);
      setError(requestError.response?.data?.error || "Could not update lead status.");
    }
  };

  const updateAssignee = async (lead, { retry = false, failure = null } = {}) => {
    const failedHandoff = failure || handoffFailures[lead.id];
    const assignedTo = retry
      ? failedHandoff?.assignedTo
      : assignments[lead.id] || lead.assignedTo?.id || "";
    if (!assignedTo) return;
    const previous = items;
    const agent = agents.find((item) => item.id === assignedTo);
    const assignmentStatus = statusAfterExpertAssignment(lead.status);
    setSavingRow(lead.id);
    setItems((rows) => rows.map((row) => row.id === lead.id ? {
      ...row,
      assignedTo: agent ? { id: agent.id, name: agent.name } : null,
      status: assignmentStatus,
    } : row));
    try {
      const response = await api.patch(`/api/ticketing-integration/acquisition-leads/${lead.id}`, {
        assignedTo,
        status: assignmentStatus,
      });
      if (response.data?.handoff?.handed === false) {
        setHandoffFailures((current) => ({
          ...current,
          [lead.id]: {
            assignedTo,
            retryable: response.data?.retryable === true || response.data?.handoff?.retryable === true,
            message:
              response.data?.warning ||
              response.data?.handoff?.reason ||
              "Lead was assigned but could not be added to Consultation.",
          },
        }));
        return;
      }
      setHandoffFailures((current) => {
        const next = { ...current };
        delete next[lead.id];
        return next;
      });
      await load();
    } catch (requestError) {
      if (!retry) setItems(previous);
      const message = requestError.response?.data?.error || "Could not assign lead.";
      if (retry) {
        setHandoffFailures((current) => ({
          ...current,
          [lead.id]: { ...failedHandoff, assignedTo, retryable: true, message },
        }));
      } else {
        setError(message);
      }
    } finally {
      setSavingRow(null);
    }
  };

  const counts = useMemo(() => ({
    all: items.length,
    widget: items.filter((lead) => lead.source === "widget").length,
    ticketing: items.filter((lead) => lead.source !== "widget").length,
  }), [items]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    const digits = term.replace(/\D/g, "");
    return items.filter((lead) => {
      const isWidget = lead.source === "widget";
      if (sourceFilter === "widget" && !isWidget) return false;
      if (sourceFilter === "ticketing" && isWidget) return false;
      if (statusFilter !== "all" && (lead.status || "pending_lms") !== statusFilter) return false;
      if (!term) return true;
      const name = String(lead.customer?.name || "").toLowerCase();
      const phone = String(lead.customer?.phone || "").replace(/\D/g, "");
      const order = displayedOrderReference(lead).toLowerCase();
      return name.includes(term) || order.includes(term) || (digits.length >= 4 && phone.includes(digits));
    });
  }, [items, sourceFilter, statusFilter, search]);

  // A filter change can leave the viewer past the end of the shorter list.
  useEffect(() => { setPage(0); }, [sourceFilter, statusFilter, search]);

  const lastValidPage = Math.max(0, Math.ceil(filteredItems.length / rowsPerPage) - 1);
  const visiblePage = Math.min(page, lastValidPage);
  useEffect(() => {
    if (page !== visiblePage) setPage(visiblePage);
  }, [page, visiblePage]);

  const pagedItems = useMemo(
    () => filteredItems.slice(visiblePage * rowsPerPage, visiblePage * rowsPerPage + rowsPerPage),
    [filteredItems, visiblePage, rowsPerPage]
  );

  if (!canAccess()) {
    return <Box p={3}><Alert severity="error">You do not have permission to access Acquisition Leads.</Alert></Box>;
  }

  return (
    <Box p={2}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
        <Box>
          <Typography variant="h6" fontWeight={700}>Acquisition Leads</Typography>
          <Typography variant="body2" color="text.secondary">Unconfirmed orders transferred after 10 days and website widget leads.</Typography>
        </Box>
        <IconButton onClick={load} aria-label="Refresh" disabled={loading}><RefreshIcon /></IconButton>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} mb={2} alignItems={{ md: "center" }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="acquisition-source-filter-label" htmlFor="acquisition-source-filter">Source</InputLabel>
          <Select
            id="acquisition-source-filter"
            labelId="acquisition-source-filter-label"
            label="Source"
            value={sourceFilter}
            onChange={(event) => setSourceFilter(event.target.value)}
          >
            <MenuItem value="all">All sources ({counts.all})</MenuItem>
            <MenuItem value="widget">Chatbot ({counts.widget})</MenuItem>
            <MenuItem value="ticketing">Ticketing ({counts.ticketing})</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="acquisition-status-filter-label" htmlFor="acquisition-status-filter">Status</InputLabel>
          <Select
            id="acquisition-status-filter"
            labelId="acquisition-status-filter-label"
            label="Status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <MenuItem value="all">All statuses</MenuItem>
            {editableStatuses.map((status) => (
              <MenuItem key={status} value={status}>{status.replaceAll("_", " ")}</MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          size="small"
          label="Search name, phone or order"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ minWidth: 260 }}
        />

        {(sourceFilter !== "all" || statusFilter !== "all" || search) && (
          <Button size="small" onClick={() => { setSourceFilter("all"); setStatusFilter("all"); setSearch(""); }}>
            Clear
          </Button>
        )}

        <Box flexGrow={1} />
        <Typography variant="body2" color="text.secondary">
          Showing {filteredItems.length} of {counts.all}
        </Typography>
      </Stack>

      <Paper>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Products (Title / SKU / Qty / Price)</TableCell>
                <TableCell>Total</TableCell>
                <TableCell>State</TableCell>
                {isAdmin() && <TableCell>Assign Expert</TableCell>}
                <TableCell>Status</TableCell>
                {isAdmin() && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={isAdmin() ? 9 : 7} align="center" sx={{ py: 4 }}><CircularProgress size={24} /></TableCell></TableRow>
              ) : filteredItems.length === 0 ? (
                <TableRow><TableCell colSpan={isAdmin() ? 9 : 7} align="center" sx={{ py: 4 }}>
                  {items.length === 0 ? "No data" : "No leads match these filters"}
                </TableCell></TableRow>
              ) : (
                pagedItems.map((lead) => {
                  const products = Array.isArray(lead.order?.products) ? lead.order.products : [];
                  const preview = products.slice(0, 2);
                  const selectedAgent = assignments[lead.id] || lead.assignedTo?.id || "";
                  // Already owned in Consultation or in Leads: show that expert
                  // rather than offering to assign the lead again.
                  const existingExpert = lead.existingExpert?.name || "";
                  const selectedAgentOption = agents.find((agent) => agent.id === selectedAgent);
                  const storedAssignedExpert = String(lead.assignedTo?.name || "").trim();
                  const unavailableAssignedExpert = selectedAgent && !selectedAgentOption
                    ? storedAssignedExpert || selectedAgent
                    : "";
                  const readOnlyExpert = existingExpert || unavailableAssignedExpert;
                  const persistedHandoffStatus = String(lead.existingExpert?.handoffStatus || "");
                  const persistedHandoffFailure =
                    ["pending", "failed"].includes(persistedHandoffStatus)
                      ? {
                          assignedTo: selectedAgent,
                          retryable: lead.existingExpert?.handoffRetryable === true,
                          message:
                            lead.existingExpert?.handoffReason ||
                            (persistedHandoffStatus === "pending"
                              ? "Consultation handoff did not finish. Retry the handoff."
                              : "Consultation details could not be saved. Retry the handoff."),
                        }
                      : null;
                  const handoffFailure = handoffFailures[lead.id] || persistedHandoffFailure;
                  const currency = lead.order?.currency || "INR";

                  return (
                    <TableRow key={lead.id} hover>
                      <TableCell>{lead.escalationAt ? dayjs(lead.escalationAt).format("DD MMM, hh:mm a") : "-"}</TableCell>
                      <TableCell>
                        <Stack spacing={0.5}>
                          <Typography fontWeight={600}>{lead.customer?.name || "-"}</Typography>
                          <Typography variant="body2" color="text.secondary">{lead.customer?.email || "-"}</Typography>
                          <Typography variant="caption" color="text.secondary">{lead.source === "widget" ? "Website widget" : displayedOrderReference(lead) || "-"}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>{lead.customer?.phone || "-"}</TableCell>
                      <TableCell>
                        <Stack spacing={0.5}>
                          {lead.source === "widget" ? <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{lead.context || "-"}</Typography> : preview.length ? preview.map((product, index) => (
                            <Typography key={`${product.title}-${index}`} variant="body2">
                              <b>{product.title || "-"}</b>{product.sku ? ` - ${product.sku}` : ""} • x{product.quantity || 1} • {formatMoney(product.price || 0, currency)}
                            </Typography>
                          )) : <Typography variant="body2">-</Typography>}
                          {products.length > preview.length && <Typography variant="caption" color="text.secondary">+{products.length - preview.length} more</Typography>}
                        </Stack>
                      </TableCell>
                      <TableCell>{lead.source === "widget" ? "" : formatMoney(lead.order?.totalAmount, currency)}</TableCell>
                      <TableCell>{lead.source === "widget" ? "" : addressState(lead.order?.address)}</TableCell>
                      {isAdmin() && (
                        <TableCell>
                          {readOnlyExpert ? (
                            <Stack spacing={1} sx={{ minWidth: 260 }}>
                              <Typography variant="body2" fontWeight={600}>{readOnlyExpert}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {unavailableAssignedExpert && !existingExpert
                                  ? agentsLoaded
                                    ? "Assigned expert · inactive or excluded from assignment options"
                                    : "Assigned expert · checking assignment availability"
                                  : handoffFailure
                                  ? "Assigned expert · Consultation handoff incomplete"
                                  : lead.existingExpert?.from === "customer"
                                    ? "Already in Consultation"
                                    : "Already assigned in Leads"}
                              </Typography>
                              {handoffFailure && (
                                <Alert severity="warning" sx={{ py: 0.25 }}>
                                  Assignment saved. {handoffFailure.message}
                                </Alert>
                              )}
                            </Stack>
                          ) : (
                            <Stack spacing={1} sx={{ minWidth: 260 }}>
                              <FormControl size="small" fullWidth>
                                <InputLabel>Expert</InputLabel>
                                <Select
                                  label="Expert"
                                  value={selectedAgent}
                                  onChange={(event) => setAssignments((current) => ({ ...current, [lead.id]: event.target.value }))}
                                >
                                  {agents.map((agent) => <MenuItem key={agent.id} value={agent.id}>{agent.name}</MenuItem>)}
                                </Select>
                              </FormControl>
                              {handoffFailure && (
                                <Alert severity="warning" sx={{ py: 0.25 }}>
                                  Assignment saved. {handoffFailure.message}
                                </Alert>
                              )}
                            </Stack>
                          )}
                        </TableCell>
                      )}
                      <TableCell>
                        <Select size="small" value={lead.status || "pending_lms"} onChange={(event) => updateStatus(lead, event.target.value)}>
                          {editableStatuses.map((status) => <MenuItem key={status} value={status}><Chip size="small" label={status.replaceAll("_", " ")} /></MenuItem>)}
                        </Select>
                      </TableCell>
                      {isAdmin() && (
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="contained"
                            onClick={() => updateAssignee(lead, {
                              retry: Boolean(handoffFailure),
                              failure: handoffFailure,
                            })}
                            disabled={
                              Boolean(unavailableAssignedExpert) ||
                              (Boolean(existingExpert) && !handoffFailure) ||
                              !selectedAgent ||
                              savingRow === lead.id ||
                              (Boolean(handoffFailure) && !handoffFailure.retryable)
                            }
                            sx={{ bgcolor: "#000", ":hover": { bgcolor: "#111" } }}
                          >
                            {savingRow === lead.id
                              ? handoffFailure ? "Retrying..." : "Saving..."
                              : handoffFailure ? "Retry handoff" : "Save"}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={filteredItems.length}
          page={visiblePage}
          onPageChange={(_event, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </Paper>
    </Box>
  );
}
