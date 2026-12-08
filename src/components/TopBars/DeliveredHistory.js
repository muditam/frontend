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
} from "@mui/material";
import axios from "axios";
import { clearCachedData, getCachedData } from "../../utils/apiCache";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "https://muditamleads-14f32a10d7f7.herokuapp.com").replace(/\/+$/, "");
const DELIVERED_HISTORY_CACHE_TTL_MS = 5 * 60 * 1000;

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
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [dirtyIds, setDirtyIds] = useState(() => new Set());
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
      const cacheKey = `delivered-history:list:v2:${role || "all"}:${fullName || "all"}`;
      const list = await getCachedData(cacheKey, async () => {
        const res = await axios.get(`${API_BASE}/api/deliver-history`, {
          params: { role, fullName }, signal: controller.signal,
          timeout: 15000, withCredentials: true,
        });
        if (!Array.isArray(res.data)) throw new Error("Invalid delivered history response");
        return res.data;
      }, DELIVERED_HISTORY_CACHE_TTL_MS);
      if (controller.signal.aborted || requestId.current !== id) return;
      setAgents(list.filter((emp) => !isTechHelperDepartment(emp)).sort(sortByFullName));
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
      ? { ...emp, monthlyDeliveredSales: { ...emp.monthlyDeliveredSales, [month]: amount } }
      : emp));
    setDirtyIds((current) => new Set([...current, employeeId]));
  };

  const handleSave = async () => {
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);
    setError("");
    try {
      for (const emp of agents.filter((item) => dirtyIds.has(item._id))) {
        await axios.put(`${API_BASE}/api/deliver-history/${emp._id}/monthly-sales`, {
          monthlyDeliveredSales: emp.monthlyDeliveredSales || {},
        }, { timeout: 15000, withCredentials: true });
        clearCachedData("delivered-history:");
        setDirtyIds((current) => {
          const next = new Set(current);
          next.delete(emp._id);
          return next;
        });
      }
    } catch (err) {
      setError("Some changes could not be saved. Your unsaved edits are kept; click Save Changes to retry.");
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

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" mb={2}>
        <Typography variant="h6">Delivered Sales History</Typography>
        {editable && (
          <Button variant="contained" color="primary" onClick={handleSave} disabled={saving || loading || !dirtyIds.size}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} action={agents.length === 0 ? <Button onClick={fetchData}>Retry</Button> : null}>{error}</Alert>}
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
                  {emp.fullName}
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
    </Box>
  );
};

export default DeliveredHistory;
