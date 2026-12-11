import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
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
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const api = axios.create({ baseURL: API_BASE, withCredentials: true, timeout: 15000 });
const PAGE_SIZE = 50;
const EMPTY_FILTERS = { dateFrom: "", dateTo: "", agentRole: "", agentName: "", productType: "", search: "" };

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatAmount(value) {
  if (value == null || (typeof value === "string" && !value.trim())) return "—";
  if (typeof value !== "number" && typeof value !== "string") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function RedcliffeTeamBookingsPage() {
  const [items, setItems] = useState([]);
  const [agents, setAgents] = useState([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [filterDraft, setFilterDraft] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const pageCursorsRef = useRef([null]);
  // Tracks the latest issued request so a slow/older response (e.g. a manual
  // Refresh click overtaken by a filter change) can never overwrite rows
  // from a newer request, even if its network call can't be aborted in time.
  const requestIdRef = useRef(0);
  const controllerRef = useRef(null);

  const loadBookings = useCallback(async (filters = appliedFilters, pageIndex = page) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => String(value || "").trim())
      );
      params.limit = PAGE_SIZE;
      const cursor = pageCursorsRef.current[pageIndex];
      if (cursor) params.cursor = cursor;
      const response = await api.get("/api/retention-sales/team-test-bookings", {
        signal: controller.signal, params,
      });
      if (requestId !== requestIdRef.current) return;
      setItems(Array.isArray(response.data?.items) ? response.data.items : []);
      if (Array.isArray(response.data?.agents)) setAgents(response.data.agents);
      setHasNext(response.data?.hasMore === true);
      if (response.data?.nextCursor) pageCursorsRef.current[pageIndex + 1] = response.data.nextCursor;
      else pageCursorsRef.current.length = pageIndex + 1;
    } catch (requestError) {
      if (requestId !== requestIdRef.current) return;
      if (axios.isCancel(requestError) || requestError.code === "ERR_CANCELED") return;
      setItems([]);
      setHasNext(false);
      setError(requestError.response?.data?.message || "Team bookings could not be loaded. Please retry.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => {
    loadBookings();
    return () => controllerRef.current?.abort();
  }, [loadBookings]);

  const visibleItems = items;
  const availableAgents = agents.filter((agent) => !filterDraft.agentRole || agent.role === filterDraft.agentRole);

  const updateDraft = (field) => (event) => {
    const value = event.target.value;
    setFilterDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "agentRole" ? { agentName: "" } : {}),
    }));
  };

  const applyFilters = (event) => {
    event.preventDefault();
    pageCursorsRef.current = [null];
    setHasNext(false);
    setPage(0);
    setAppliedFilters({ ...filterDraft });
  };

  const clearFilters = () => {
    setFilterDraft(EMPTY_FILTERS);
    pageCursorsRef.current = [null];
    setHasNext(false);
    setPage(0);
    setAppliedFilters({ ...EMPTY_FILTERS });
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1600, mx: "auto" }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Team Bookings</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Blood tests, related lab tests, and body or health checkups by active Retention and Sales Agents
          </Typography>
        </Box>
        <Button variant="outlined" onClick={() => loadBookings(appliedFilters, page)} disabled={loading}>
          Refresh
        </Button>
      </Box>

      <Paper component="form" variant="outlined" onSubmit={applyFilters} sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} useFlexGap flexWrap="wrap" alignItems="center">
          <TextField
            label="From date"
            type="date"
            size="small"
            value={filterDraft.dateFrom}
            onChange={updateDraft("dateFrom")}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: filterDraft.dateTo || undefined }}
          />
          <TextField
            label="To date"
            type="date"
            size="small"
            value={filterDraft.dateTo}
            onChange={updateDraft("dateTo")}
            InputLabelProps={{ shrink: true }}
            inputProps={{ min: filterDraft.dateFrom || undefined }}
          />
          <FormControl size="small" sx={{ minWidth: 165 }}>
            <InputLabel id="team-booking-role-label">Agent role</InputLabel>
            <Select labelId="team-booking-role-label" value={filterDraft.agentRole} label="Agent role" onChange={updateDraft("agentRole")}>
              <MenuItem value="">All roles</MenuItem>
              <MenuItem value="Retention Agent">Retention Agent</MenuItem>
              <MenuItem value="Sales Agent">Sales Agent</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 190 }}>
            <InputLabel id="team-booking-agent-label">Agent</InputLabel>
            <Select labelId="team-booking-agent-label" value={filterDraft.agentName} label="Agent" onChange={updateDraft("agentName")}>
              <MenuItem value="">All agents</MenuItem>
              {availableAgents.map((agent) => (
                <MenuItem key={`${agent.role}-${agent.name}`} value={agent.name}>{agent.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 155 }}>
            <InputLabel id="team-booking-product-label">Product type</InputLabel>
            <Select labelId="team-booking-product-label" value={filterDraft.productType} label="Product type" onChange={updateDraft("productType")}>
              <MenuItem value="">All related tests</MenuItem>
              <MenuItem value="Blood Test">Blood and lab tests</MenuItem>
              <MenuItem value="Full Body">Body and health checkups</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label="Search order, customer or phone"
            size="small"
            value={filterDraft.search}
            onChange={updateDraft("search")}
            sx={{ minWidth: { xs: "100%", md: 240 }, flexGrow: 1 }}
          />
          <Button type="submit" variant="contained" disabled={loading}>Apply filters</Button>
          <Button type="button" onClick={clearFilters} disabled={loading}>Clear</Button>
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => loadBookings(appliedFilters, page)}>Retry</Button>} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <TableContainer sx={{ maxHeight: "calc(100vh - 250px)" }}>
          <Table stickyHeader size="small" aria-label="Team Redcliffe test bookings">
            <TableHead>
              <TableRow>
                {["Date", "Order ID", "Agent", "Role", "Customer", "Phone", "Products", "Order amount"].map((label) => (
                  <TableCell key={label} sx={{ fontWeight: 700, whiteSpace: "nowrap", bgcolor: "grey.50" }}>{label}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>
              ) : visibleItems.length === 0 ? (
                <TableRow><TableCell colSpan={8} align="center" sx={{ py: 6, color: "text.secondary" }}>
                  {error ? "Unable to show bookings." : "No matching diagnostic or body checkup orders found."}
                </TableCell></TableRow>
              ) : visibleItems.map((item, index) => (
                <TableRow hover key={`${item.source}-${item.orderId}-${item.agentName}-${index}`}>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDate(item.orderDate)}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 600 }}>{item.orderId || "—"}</TableCell>
                  <TableCell>{item.agentName || "—"}</TableCell>
                  <TableCell>{item.agentRole || "—"}</TableCell>
                  <TableCell>{item.customerName || "—"}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{item.phone || "—"}</TableCell>
                  <TableCell sx={{ minWidth: 240 }}>{(item.products || []).join(", ") || "—"}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{formatAmount(item.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 2, px: 2, py: 1 }}>
          <Button onClick={() => setPage((current) => Math.max(0, current - 1))} disabled={loading || page === 0}>
            Previous
          </Button>
          <Typography variant="body2">Page {page + 1}</Typography>
          <Button onClick={() => setPage((current) => current + 1)} disabled={loading || !hasNext}>
            Next
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
