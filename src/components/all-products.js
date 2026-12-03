// src/pages/AllProducts.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Paper,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TablePagination,
  Select,
  MenuItem,
  Typography,
  CircularProgress,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  Divider,
  IconButton,
  TableSortLabel,
} from "@mui/material";
import FilterListIcon from "@mui/icons-material/FilterList";
import CloseIcon from "@mui/icons-material/Close";
import axios from "axios";
import { clearCachedData, getCachedData } from "../utils/apiCache";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "http://localhost:5001").replace(/\/+$/, "");
const ALL_PRODUCTS_CACHE_TTL_MS = 5 * 60 * 1000;

const sortLabelSx = {
  color: "white !important",
  "& .MuiTableSortLabel-icon": {
    opacity: 1,
    color: "white !important",
  },
};

const MONTH_OPTIONS = [
  "10 Days",
  "20 Days",
  "1 Month",
  "2 Month",
  "3 Month",
  "4 Month",
  "6 Month",
];

export default function AllProducts() {
  const [page, setPage] = useState(0); // 0-indexed (MUI)
  const [limit, setLimit] = useState(100);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0); // server total (kept for info)
  const [loading, setLoading] = useState(true);

  // key: variantId OR title|sku|price
  // value: { month: string, cohort: "Yes"|"No" }
  const [rowInputs, setRowInputs] = useState({});
  const [saveStates, setSaveStates] = useState({});
  const saveSequence = useRef({});

  // Filters UI state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [nameFilter, setNameFilter] = useState(""); // filter by title/name
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [sortBy, setSortBy] = useState("title");
  const [sortOrder, setSortOrder] = useState("asc");
  const [draftStartDate, setDraftStartDate] = useState("");
  const [draftEndDate, setDraftEndDate] = useState("");
  const [appliedStartDate, setAppliedStartDate] = useState("");
  const [appliedEndDate, setAppliedEndDate] = useState("");

  // Primary color helpers (black)
  const blackBtn = {
    bgcolor: "black",
    color: "white",
    "&:hover": { bgcolor: "#111" },
    textTransform: "none",
    borderRadius: 2,
    px: 2.5,
  };

  const keyFor = (r) =>
    r.variantId && Number(r.variantId) > 0
      ? `vid:${r.variantId}`
      : `fallback:${r.title || ""}|${r.sku || ""}|${r.price ?? 0}`;

  const ensureDefaults = (data) => {
    setRowInputs((prev) => {
      const next = { ...prev };
      for (const r of data) {
        const k = keyFor(r);
        if (!next[k]) {
          next[k] = { month: r.month ?? "", cohort: r.cohort ?? "Yes" };
        } else {
          if (!next[k].month && r.month) next[k].month = r.month;
          if (!next[k].cohort && r.cohort) next[k].cohort = r.cohort;
        }
      }
      return next;
    });
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const cacheKey = `all-products:list:${appliedStartDate || "all"}:${appliedEndDate || "all"}`;
      const payload = await getCachedData(
        cacheKey,
        async () => {
          const res = await axios.get(`${API_BASE}/api/products/from-orders`, {
            withCredentials: true,
            params: {
              page: 1,
              limit: 5000,
              startDate: appliedStartDate || undefined,
              endDate: appliedEndDate || undefined,
            },
          });

          return res.data || {};
        },
        ALL_PRODUCTS_CACHE_TTL_MS
      );

      const list = payload?.data || [];
      setRows(list);
      setTotal(payload?.total || 0);
      ensureDefaults(list);
    } catch (e) {
      console.error("Failed to load products:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, [appliedStartDate, appliedEndDate]);

  // Client-side filtering over the currently loaded rows
  const filteredRows = useMemo(() => {
    const n = nameFilter.trim().toLowerCase();
    const min = priceMin === "" ? null : Number(priceMin);
    const max = priceMax === "" ? null : Number(priceMax);

    const filtered = rows.filter((r) => {
      const nameOk = n ? (r.title || "").toLowerCase().includes(n) : true;
      const price = Number(r.price ?? 0);
      const minOk = min == null || price >= min;
      const maxOk = max == null || price <= max;
      return nameOk && minOk && maxOk;
    });

    return [...filtered].sort((a, b) => {
      const dir = sortOrder === "asc" ? 1 : -1;
      const aNumPrice = Number(a.price ?? 0);
      const bNumPrice = Number(b.price ?? 0);
      const aNumVid = Number(a.variantId ?? 0);
      const bNumVid = Number(b.variantId ?? 0);
      const aMonth = (rowInputs[keyFor(a)]?.month || a.month || "").toLowerCase();
      const bMonth = (rowInputs[keyFor(b)]?.month || b.month || "").toLowerCase();
      const aCohort = (rowInputs[keyFor(a)]?.cohort || a.cohort || "").toLowerCase();
      const bCohort = (rowInputs[keyFor(b)]?.cohort || b.cohort || "").toLowerCase();

      switch (sortBy) {
        case "variantId":
          return (aNumVid - bNumVid) * dir;
        case "soldCount":
          return (Number(a.soldCount || 0) - Number(b.soldCount || 0)) * dir;
        case "price":
          return (aNumPrice - bNumPrice) * dir;
        case "month":
          return aMonth.localeCompare(bMonth) * dir;
        case "cohort":
          return aCohort.localeCompare(bCohort) * dir;
        case "title":
        default:
          return (a.title || "").localeCompare(b.title || "") * dir;
      }
    });
  }, [rows, nameFilter, priceMin, priceMax, sortBy, sortOrder, rowInputs]);

  // Pagination should reflect filtered length
  const pagedRows = useMemo(() => {
    const start = page * limit;
    return filteredRows.slice(start, start + limit);
  }, [filteredRows, page, limit]);

  // Reset to first page when filters change for better UX
  useEffect(() => {
    setPage(0);
  }, [nameFilter, priceMin, priceMax]);

  useEffect(() => {
    const today = new Date();
    const end = today.toISOString().slice(0, 10);
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    const startStr = start.toISOString().slice(0, 10);
    setDraftStartDate(startStr);
    setDraftEndDate(end);
    setAppliedStartDate(startStr);
    setAppliedEndDate(end);
  }, []);

  const handleChangePage = (_, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (e) => {
    setLimit(parseInt(e.target.value, 10));
    setPage(0);
  };

  const saveMeta = async ({ variantId, title, sku, price, month, cohort }) => {
    await axios.post(`${API_BASE}/api/products/from-orders/meta`, {
      variantId,
      title,
      sku,
      price,
      month,
      cohort,
    }, { withCredentials: true });
    clearCachedData("all-products:");
    clearCachedData("retention-agent:overview:");
    clearCachedData("retention-overview-combined:");
  };

  const saveField = async (k, field, value) => {
    const row = rows.find((r) => keyFor(r) === k);
    if (!row) return;
    const stateKey = `${k}:${field}`;
    const sequence = (saveSequence.current[stateKey] || 0) + 1;
    saveSequence.current[stateKey] = sequence;
    setSaveStates((current) => ({ ...current, [stateKey]: { saving: true, error: "", value } }));
    try {
      await saveMeta({
        variantId: row.variantId,
        title: row.title,
        sku: row.sku ?? "",
        price: row.price ?? 0,
        [field]: value,
      });
      if (saveSequence.current[stateKey] !== sequence) return;
      setRowInputs((current) => ({
        ...current,
        [k]: { ...(current[k] || { month: "", cohort: "Yes" }), [field]: value },
      }));
      setRows((current) => current.map((item) => keyFor(item) === k ? { ...item, [field]: value } : item));
      setSaveStates((current) => ({ ...current, [stateKey]: { saving: false, error: "", value: null } }));
    } catch (error) {
      if (saveSequence.current[stateKey] !== sequence) return;
      const message = error?.response?.data?.message || "Could not save this setting. Please retry.";
      setSaveStates((current) => ({ ...current, [stateKey]: { saving: false, error: message, value } }));
    }
  };

  const handleMonthChange = (k, v) => saveField(k, "month", v);
  const handleCohortChange = (k, v) => saveField(k, "cohort", v);

  const clearFilters = () => {
    setNameFilter("");
    setPriceMin("");
    setPriceMax("");
  };

  const onSort = (key) => {
    if (sortBy === key) {
      setSortOrder((s) => (s === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(key);
    setSortOrder("asc");
  };

  const totalSoldCount = useMemo(
    () => filteredRows.reduce((sum, r) => sum + Number(r.soldCount || 0), 0),
    [filteredRows]
  );

  const applyDateRange = () => {
    setAppliedStartDate(draftStartDate || "");
    setAppliedEndDate(draftEndDate || "");
    setPage(0);
  };

  return (
    <Box sx={{ p: { xs: 1.5, md: 2 }, maxWidth: 1200, mx: "auto" }}>
      {/* Header Bar */}
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 2,
          borderRadius: 3,
          border: "1px solid #eaeaea",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: "black" }}>
            All Products
          </Typography>
          <Typography variant="body2" sx={{ color: "#6b7280" }}>
            From Orders · {filteredRows.length} item{filteredRows.length !== 1 ? "s" : ""}
            {filteredRows.length !== rows.length ? (
              <>&nbsp;· Filtered</>
            ) : null}
          </Typography>
          <Typography variant="body2" sx={{ color: "#111", fontWeight: 600, mt: 0.5 }}>
            Variants Sold Count: {totalSoldCount}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5} alignItems="center">
          <TextField
            size="small"
            type="date"
            label="Start Date"
            value={draftStartDate}
            onChange={(e) => setDraftStartDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            size="small"
            type="date"
            label="End Date"
            value={draftEndDate}
            onChange={(e) => setDraftEndDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <Button sx={blackBtn} variant="contained" onClick={applyDateRange}>
            Calculate
          </Button>
          <Button
            startIcon={<FilterListIcon />}
            onClick={() => setFiltersOpen(true)}
            sx={blackBtn}
            variant="contained"
          >
            Filters
          </Button>
        </Stack>
      </Paper>

      {/* Data Card */}
      <Paper
        elevation={0}
        sx={{
          overflow: "hidden",
          borderRadius: 3,
          border: "1px solid #eaeaea",
        }}
      >
        {/* Table */}
        <Box sx={{ position: "relative" }}>
          {loading && (
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "rgba(255,255,255,0.6)",
                zIndex: 2,
              }}
            >
              <CircularProgress />
            </Box>
          )}
          <Table stickyHeader>
            <TableHead>
              <TableRow
                sx={{
                  "& th": {
                    bgcolor: "black",
                    color: "white",
                    fontWeight: 700,
                    borderColor: "#1f2937",
                  },
                }}
              >
                <TableCell align="left">
                  <TableSortLabel
                    active={sortBy === "title"}
                    direction={sortBy === "title" ? sortOrder : "asc"}
                    onClick={() => onSort("title")}
                    sx={sortLabelSx}
                  >
                    Title
                  </TableSortLabel>
                </TableCell>
                <TableCell align="center">
                  <TableSortLabel
                    active={sortBy === "variantId"}
                    direction={sortBy === "variantId" ? sortOrder : "asc"}
                    onClick={() => onSort("variantId")}
                    sx={sortLabelSx}
                  >
                    Variant ID
                  </TableSortLabel>
                </TableCell>
                <TableCell align="center">
                  <TableSortLabel
                    active={sortBy === "soldCount"}
                    direction={sortBy === "soldCount" ? sortOrder : "asc"}
                    onClick={() => onSort("soldCount")}
                    sx={sortLabelSx}
                  >
                    Variant Sold
                  </TableSortLabel>
                </TableCell>
                <TableCell align="center">
                  <TableSortLabel
                    active={sortBy === "price"}
                    direction={sortBy === "price" ? sortOrder : "asc"}
                    onClick={() => onSort("price")}
                    sx={sortLabelSx}
                  >
                    Price
                  </TableSortLabel>
                </TableCell>
                <TableCell align="center">
                  <TableSortLabel
                    active={sortBy === "month"}
                    direction={sortBy === "month" ? sortOrder : "asc"}
                    onClick={() => onSort("month")}
                    sx={sortLabelSx}
                  >
                    Month
                  </TableSortLabel>
                </TableCell>
                <TableCell align="center">
                  <TableSortLabel
                    active={sortBy === "cohort"}
                    direction={sortBy === "cohort" ? sortOrder : "asc"}
                    onClick={() => onSort("cohort")}
                    sx={sortLabelSx}
                  >
                    Cohort
                  </TableSortLabel>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((r, idx) => {
                const k = keyFor(r);
                const inputs = rowInputs[k] || { month: "", cohort: "Yes" };
                const monthSave = saveStates[`${k}:month`] || {};
                const cohortSave = saveStates[`${k}:cohort`] || {};
                return (
                  <TableRow
                    key={`${k}-${idx}`}
                    sx={{
                      "&:hover": { bgcolor: "#fafafa" },
                      "& td": { borderColor: "#f1f1f1" },
                    }}
                  >
                    <TableCell sx={{ fontWeight: 600 }}>{r.title || "-"}</TableCell>
                    <TableCell>{r.variantId || "-"}</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 600 }}>
                      {Number(r.soldCount || 0)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {formatPrice(r.price)}
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.5} alignItems="flex-start">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Select
                            size="small"
                            value={inputs.month}
                            onChange={(e) => handleMonthChange(k, e.target.value)}
                            disabled={monthSave.saving}
                            displayEmpty
                            inputProps={{ "aria-label": `Duration for ${r.title || "product"}` }}
                            sx={{
                              minWidth: 160,
                              "& .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                              "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                              "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                            }}
                          >
                            <MenuItem value="">
                              <em>Select</em>
                            </MenuItem>
                            {MONTH_OPTIONS.map((opt) => (
                              <MenuItem key={opt} value={opt}>
                                {opt}
                              </MenuItem>
                            ))}
                          </Select>
                          {monthSave.saving && <CircularProgress size={18} aria-label="Saving duration" />}
                        </Stack>
                        {monthSave.error && (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <Typography variant="caption" color="error" role="alert">{monthSave.error}</Typography>
                            <Button size="small" color="error" onClick={() => saveField(k, "month", monthSave.value)}>Retry</Button>
                          </Stack>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.5} alignItems="flex-start">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Select
                            size="small"
                            value={inputs.cohort}
                            onChange={(e) => handleCohortChange(k, e.target.value)}
                            disabled={cohortSave.saving}
                            inputProps={{ "aria-label": `Cohort for ${r.title || "product"}` }}
                            sx={{
                              minWidth: 120,
                              "& .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                              "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                              "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                            }}
                          >
                            <MenuItem value="Yes">Yes</MenuItem>
                            <MenuItem value="No">No</MenuItem>
                          </Select>
                          {cohortSave.saving && <CircularProgress size={18} aria-label="Saving cohort" />}
                        </Stack>
                        {cohortSave.error && (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <Typography variant="caption" color="error" role="alert">{cohortSave.error}</Typography>
                            <Button size="small" color="error" onClick={() => saveField(k, "cohort", cohortSave.value)}>Retry</Button>
                          </Stack>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!loading && pagedRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    No products found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>

        {/* Footer / Pagination */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            px: 2,
            py: 1,
            borderTop: "1px solid #eaeaea",
          }}
        >
          <TablePagination
            component="div"
            count={filteredRows.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={limit}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[25, 50, 100, 250]}
          />
        </Box>
      </Paper>

      {/* Filters Dialog */}
      <Dialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", pr: 1 }}>
          <Typography sx={{ fontWeight: 800, color: "black" }}>Filters</Typography>
          <Box sx={{ flex: 1 }} />
          <IconButton onClick={() => setFiltersOpen(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={2.5}>
            <TextField
              label="Filter by Name"
              placeholder="e.g., Ashwagandha"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              fullWidth
              InputLabelProps={{ sx: { color: "#111" } }}
              sx={{
                "& .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
              }}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Price Min"
                type="number"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                fullWidth
                InputLabelProps={{ sx: { color: "#111" } }}
                sx={{
                  "& .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                  "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                }}
              />
              <TextField
                label="Price Max"
                type="number"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                fullWidth
                InputLabelProps={{ sx: { color: "#111" } }}
                sx={{
                  "& .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                  "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "black" },
                }}
              />
            </Stack>
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={clearFilters} sx={{ color: "black", textTransform: "none" }}>
            Clear
          </Button>
          <Button
            onClick={() => setFiltersOpen(false)}
            sx={blackBtn}
            variant="contained"
          >
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function formatPrice(p) {
  if (p == null) return "-";
  const num = Number(p);
  if (!Number.isFinite(num)) return String(p);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return num.toFixed(2);
  }
}
