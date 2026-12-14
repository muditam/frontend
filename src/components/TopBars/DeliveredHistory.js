import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Alert,
  TablePagination,
  TextField,
  Button,
  CircularProgress,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import axios from "axios";
import { clearCachedData, getCachedData } from "../../utils/apiCache";
import { normalizeDeliveredSalesMonths } from "../../utils/deliveredSalesMonths";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "https://muditamleads-14f32a10d7f7.herokuapp.com").replace(/\/+$/, "");
const DELIVERED_HISTORY_CACHE_TTL_MS = 5 * 60 * 1000;
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const formatSyncDate = value => value && Number.isFinite(new Date(value).getTime())
  ? `${new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST` : "—";
const syncLabels = { complete: "Complete", pending: "Backlog pending", not_synced: "Not synced yet", unavailable: "Sync status unavailable" };

const isTechHelperDepartment = (employee = {}) =>
  (employee?.department || "").toLowerCase().trim() === "tech helper";

const sortByFullName = (left = {}, right = {}) =>
  (left?.fullName || "").localeCompare(right?.fullName || "", undefined, {
    sensitivity: "base",
  });

const DeliveredHistory = () => {
  const [agents, setAgents] = useState([]);
  const [monthKeys, setMonthKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sync, setSync] = useState(null);
  const [breakdown, setBreakdown] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [dirtyIds, setDirtyIds] = useState(() => new Set());
  const originalMonths = useRef({});
  const editedMonths = useRef({});
  const [saveConflict, setSaveConflict] = useState(false);
  const requestId = useRef(0);
  const abortController = useRef(null);
  const saveInFlight = useRef(false);

  const storedUser = JSON.parse(sessionStorage.getItem("user") || "{}");
  const role = storedUser.role;
  const fullName = storedUser.fullName;
  const userRole = (role || "").toLowerCase().trim();
  const editable = userRole !== "sales agent" && userRole !== "retention agent";

  const fetchData = useCallback(async () => {
    const id = ++requestId.current;
    abortController.current?.abort();
    const controller = new AbortController();
    abortController.current = controller;
    setLoading(true);
    setError("");
    try {
      const cacheKey = `delivered-history:list:v3:${role || "all"}:${fullName || "all"}`;
      const data = await getCachedData(cacheKey, async () => {
        const res = await axios.get(`${API_BASE}/api/deliver-history`, {
          params: { role, fullName, includeSyncStatus: "true" }, signal: controller.signal,
          timeout: 15000, withCredentials: true,
        });
        // Support the previous backend during a rolling deployment.
        if (Array.isArray(res.data)) return { items: res.data, sync: { status: "unavailable" } };
        if (!Array.isArray(res.data?.items)) throw new Error("Invalid delivered history response");
        return res.data;
      }, DELIVERED_HISTORY_CACHE_TTL_MS);
      if (controller.signal.aborted || requestId.current !== id) return;
      const list = data.items;
      setSync(data.sync || { status: "unavailable" });
      setBreakdown(null);
      originalMonths.current = Object.fromEntries(list.map(emp => [emp._id, normalizeDeliveredSalesMonths(emp.monthlyDeliveredSales)]));
      editedMonths.current = {};
      setSaveConflict(false);
      setAgents(list
        .filter((emp) => !isTechHelperDepartment(emp))
        .map((emp) => ({
          ...emp,
          monthlyDeliveredSales: normalizeDeliveredSalesMonths(emp.monthlyDeliveredSales),
        }))
        .sort(sortByFullName));
      setDirtyIds(new Set());
      setPage(0);
      const start = new Date(2024, 2, 1);
      const now = new Date();
      const months = [];
      while (start <= now) {
        months.push(start.toLocaleString("en-US", { month: "short", year: "2-digit" }));
        start.setMonth(start.getMonth() + 1);
      }
      setMonthKeys(months.reverse());
    } catch (err) {
      if (!controller.signal.aborted && requestId.current === id) {
        setError("Delivered sales history could not be loaded. Please retry.");
      }
    } finally {
      if (!controller.signal.aborted && requestId.current === id) setLoading(false);
    }
  }, [role, fullName]);

  useEffect(() => {
    fetchData();
    return () => { ++requestId.current; abortController.current?.abort(); };
  }, [fetchData]);

  const handleChange = (employeeId, month, value) => {
    const amount = Math.max(0, parseInt(value, 10) || 0);
    setAgents((current) => current.map((emp) => emp._id === employeeId
      ? { ...emp, monthlyDeliveredSales: { ...normalizeDeliveredSalesMonths(emp.monthlyDeliveredSales), [month]: amount } }
      : emp));
    (editedMonths.current[employeeId] ||= new Set()).add(month);
    setDirtyIds((current) => new Set([...current, employeeId]));
  };

  const handleSave = async () => {
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);
    setError("");
    try {
      for (const emp of agents.filter((item) => dirtyIds.has(item._id))) {
        const months = [...(editedMonths.current[emp._id] || [])];
        const result = await axios.put(`${API_BASE}/api/deliver-history/${emp._id}/monthly-sales`, {
          monthlyDeliveredSales: Object.fromEntries(months.map(month => [month, emp.monthlyDeliveredSales[month]])),
          expectedMonthlyDeliveredSales: Object.fromEntries(months.map(month => [month, originalMonths.current[emp._id]?.[month] || 0])),
        }, { timeout: 15000, withCredentials: true });
        const saved = result?.data;
        if (saved?._id !== emp._id || !saved.monthlyDeliveredSales ||
            typeof saved.monthlyDeliveredSales !== "object" || Array.isArray(saved.monthlyDeliveredSales)) {
          throw new Error("The server did not confirm the saved delivered sales.");
        }
        originalMonths.current[emp._id] = normalizeDeliveredSalesMonths(saved.monthlyDeliveredSales);
        delete editedMonths.current[emp._id];
        setAgents(current => current.map(item => item._id === emp._id
          ? { ...item, ...saved, monthlyDeliveredSales: originalMonths.current[emp._id] } : item));
        clearCachedData("delivered-history:");
        setDirtyIds((current) => {
          const next = new Set(current);
          next.delete(emp._id);
          return next;
        });
      }
    } catch (err) {
      if (err.response?.status === 409) {
        setSaveConflict(true);
        clearCachedData("delivered-history:");
        setError("Delivered sales changed since this page was loaded. Reload the latest figures and reapply your unsaved edits.");
      } else {
        setError("Some changes could not be saved. Your unsaved edits are kept; click Save Changes to retry.");
      }
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };
  const years = useMemo(() => [...new Set(monthKeys.map((month) => `20${month.slice(-2)}`))], [monthKeys]);
  const filteredMonths = useMemo(() => monthKeys.filter((month) =>
    !yearFilter || `20${month.slice(-2)}` === yearFilter
  ), [monthKeys, yearFilter]);
  const filteredAgents = useMemo(() => {
    const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return agents.filter((emp) => {
      const name = String(emp.fullName || "").toLowerCase();
      return terms.every((term) => name.includes(term)) &&
        (!roleFilter || String(emp.role || "").toLowerCase().trim() === roleFilter);
    });
  }, [agents, search, roleFilter]);
  const visibleAgents = filteredAgents.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  const detailEmployee = breakdown && agents.find(emp => emp._id === breakdown.employeeId);
  const detailMonth = breakdown?.month;
  const breakdownMonths = monthKeys.filter(month => Number(month.slice(-2)) > 26 ||
    (month.endsWith("26") && ["Sep", "Oct", "Nov", "Dec"].includes(month.slice(0, 3))));
  const hasBreakdown = detailEmployee?.manualMonthlyDeliveredSales && detailEmployee?.autoMonthlyDeliveredSales;
  const savedTotal = detailEmployee ? originalMonths.current[detailEmployee._id]?.[detailMonth] || 0 : 0;
  const draftTotal = detailEmployee?.monthlyDeliveredSales?.[detailMonth] || 0;

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" mb={2}>
        <Typography variant="h6">Delivered Sales History</Typography>
        {editable && (
          <Button variant="contained" color="primary" onClick={handleSave} disabled={saving || loading || saveConflict || !dirtyIds.size}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        )}
      </Box>

      {!loading && sync && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }} role="status">
        {syncLabels[sync.status] || syncLabels.unavailable}
        {sync.lastPublishedAt && ` · Last updated: ${formatSyncDate(sync.lastPublishedAt)}`}
        {sync.coveredThrough && ` · Fully checked through: ${formatSyncDate(sync.coveredThrough)}`}
      </Typography>}
      {error && <Alert severity="error" sx={{ mb: 2 }} action={saveConflict ? <Button onClick={fetchData}>Reload latest</Button> : agents.length === 0 ? <Button onClick={fetchData}>Retry</Button> : null}>{error}</Alert>}
      <Box display="flex" flexWrap="wrap" alignItems="center" gap={2} mb={2}>
        <TextField
          id="delivered-history-search" label="Search employee" size="small"
          value={search} sx={{ minWidth: 220, flexGrow: 1, maxWidth: 360 }}
          onChange={(event) => { setSearch(event.target.value); setPage(0); }}
        />
        <TextField
          id="delivered-history-role" label="Role" select size="small"
          SelectProps={{ native: true }} InputLabelProps={{ shrink: true }}
          value={roleFilter} sx={{ minWidth: 180 }}
          onChange={(event) => { setRoleFilter(event.target.value); setPage(0); }}
        >
          <option value="">All roles</option>
          <option value="sales agent">Sales Agent</option>
          <option value="retention agent">Retention Agent</option>
        </TextField>
        <TextField
          id="delivered-history-year" label="Year" select size="small"
          SelectProps={{ native: true }} InputLabelProps={{ shrink: true }}
          value={yearFilter} sx={{ minWidth: 140 }}
          onChange={(event) => { setYearFilter(event.target.value); }}
        >
          <option value="">All years</option>
          {years.map((year) => <option key={year} value={year}>{year}</option>)}
        </TextField>
        <Button disabled={!search && !roleFilter && !yearFilter} onClick={() => {
          setSearch(""); setRoleFilter(""); setYearFilter(""); setPage(0);
        }}>Clear filters</Button>
      </Box>
      <TableContainer component={Paper} sx={{ overflowX: "auto", maxWidth: "100%" }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell
                sx={{
                  position: "sticky",
                  left: 0,
                  zIndex: 3,
                  backgroundColor: "#f5f5f5",
                  minWidth: 180,
                  fontWeight: "bold",
                  textAlign: "center",
                }}
              >
                Name
              </TableCell>
              <TableCell
                sx={{
                  position: "sticky",
                  left: 180,
                  zIndex: 3,
                  backgroundColor: "#f5f5f5",
                  minWidth: 140,
                  fontWeight: "bold",
                  textAlign: "center",
                }}
              >
                {yearFilter ? `${yearFilter} Sales` : "Total Sales"}
              </TableCell>
              {filteredMonths.map((month, idx) => (
                <TableCell
                  key={idx}
                  sx={{
                    minWidth: 100,
                    fontWeight: "bold",
                    backgroundColor: "#f5f5f5",
                    textAlign: "center",
                  }}
                >
                  {month}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={Math.max(2 + filteredMonths.length, 2)} align="center" sx={{ py: 6 }}>
                  <CircularProgress size={34} />
                </TableCell>
              </TableRow>
            ) : filteredAgents.length ? (
              visibleAgents.map((emp) => (
              <TableRow key={emp._id}>
                <TableCell
                  sx={{
                    position: "sticky",
                    left: 0,
                    backgroundColor: "white",
                    zIndex: 2,
                    minWidth: 180,
                    textAlign: "center",
                  }}
                >
                  <Box display="flex" alignItems="center" justifyContent="center">
                    {emp.fullName}
                    <IconButton size="small" aria-label={`View ${emp.fullName} sales breakdown`}
                      onClick={() => setBreakdown({ employeeId: emp._id, month: null })}>
                      <InfoOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell
                  sx={{
                    position: "sticky",
                    left: 180,
                    backgroundColor: "white",
                    zIndex: 2,
                    minWidth: 140,
                    textAlign: "center",
                    fontWeight: 500,
                  }}
                >
                  {filteredMonths.reduce(
                    (total, key) => total + (Number(emp.monthlyDeliveredSales?.[key]) || 0),
                    0
                  )}
                </TableCell>

                {filteredMonths.map((month) => (
                  <TableCell key={month} sx={{ minWidth: 120, textAlign: "center" }}>
                    <Box display="flex" alignItems="center" justifyContent="center">
                    {userRole === "sales agent" || userRole === "retention agent" ? (
                      <Typography>
                        {emp.monthlyDeliveredSales?.[month] || 0}
                      </Typography>
                    ) : (
                      <input
                        aria-label={`${emp.fullName} ${month} delivered sales`}
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        disabled={saving}
                        value={emp.monthlyDeliveredSales?.[month] ?? ""}
                        style={{ width: 90, padding: "8px 6px", border: "1px solid #cbd5e1", borderRadius: 4, textAlign: "center", font: "inherit" }}
                        onChange={(e) => handleChange(emp._id, month, e.target.value)}
                      />
                    )}
                    </Box>
                  </TableCell>
                ))}
              </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={Math.max(2 + filteredMonths.length, 2)} align="center" sx={{ py: 4 }}>
                  {agents.length ? "No employees match your filters." : "No delivered sales history found."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div" count={filteredAgents.length} page={page} rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[10, 25, 50]}
        onPageChange={(_, next) => setPage(next)}
        onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
      />
      <Dialog open={Boolean(detailEmployee)} onClose={() => setBreakdown(null)} aria-labelledby="delivered-sales-breakdown-title" maxWidth="xs" fullWidth>
        <DialogTitle id="delivered-sales-breakdown-title">Sales breakdown · {detailEmployee?.fullName}</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>Warn: Values through August 2026 were entered manually.</Alert>
          <Box display="flex" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
            {breakdownMonths.map(month => <Button key={month} size="small"
              variant={detailMonth === month ? "contained" : "outlined"}
              aria-pressed={detailMonth === month}
              onClick={() => setBreakdown(current => ({ ...current, month }))}>{month}</Button>)}
          </Box>
          {!detailMonth ? <Typography color="text.secondary">Select a month to view its details.</Typography> : <>
          <Typography sx={{ mb: 1, fontWeight: 600 }}>{detailMonth}</Typography>
          {hasBreakdown ? <>
            <Typography>Automatic revenue: {money.format(detailEmployee.autoMonthlyDeliveredSales[detailMonth] || 0)}</Typography>
            <Typography>Manual amount / adjustment: {money.format(detailEmployee.manualMonthlyDeliveredSales[detailMonth] || 0)}</Typography>
          </> : <Typography>Breakdown unavailable. Reload after the server update.</Typography>}
          <Typography sx={{ mt: 1, fontWeight: 600 }}>Saved total: {money.format(savedTotal)}</Typography>
          {hasBreakdown && (Number(detailEmployee.autoMonthlyDeliveredSales[detailMonth]) || 0) + (Number(detailEmployee.manualMonthlyDeliveredSales[detailMonth]) || 0) < 0 &&
            <Typography variant="body2">The combined total is limited to ₹0.</Typography>}
          {draftTotal !== savedTotal && <Typography sx={{ mt: 1 }}>Unsaved total: {money.format(draftTotal)}</Typography>}
          </>}
        </DialogContent>
        <DialogActions><Button onClick={() => setBreakdown(null)}>Close</Button></DialogActions>
      </Dialog>
    </Box>
  );
};

export default DeliveredHistory;
