import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Checkbox,
  FormControl,
  FormControlLabel,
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
  Tooltip,
  Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function formatCurrency(value) {
  const numericValue = Number(value || 0);
  const amount = Number.isFinite(numericValue)
    ? Math.round(numericValue * 100) / 100
    : 0;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function productSummary(items = []) {
  if (!Array.isArray(items) || items.length === 0) return "-";
  return items
    .map((item) => {
      const label = item.sku || item.title || "Product";
      return `${label} x${Number(item.quantity || 0)}`;
    })
    .join(", ");
}

function addressSummary(address = {}) {
  return [
    address.address1,
    address.address2,
    address.city,
    address.province,
    address.zip,
  ]
    .filter(Boolean)
    .join(", ") || "-";
}

function canMarkAsPaid(order = {}) {
  const paymentMode = String(order.paymentMode || order.shopifyOrderPayload?.paymentMode || "").toLowerCase();
  const paymentStatus = String(order.paymentStatus || order.shopifyOrderPayload?.paymentStatus || "").toLowerCase();
  return (
    paymentMode === "cod" ||
    paymentMode === "partial paid" ||
    paymentStatus === "cod" ||
    paymentStatus === "pending" ||
    paymentStatus === "partially_paid" ||
    paymentStatus === "partially paid"
  );
}

export default function FutureOrdersPage() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("pending");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [paymentMode, setPaymentMode] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmOrder, setConfirmOrder] = useState(null);
  const [deleteOrder, setDeleteOrder] = useState(null);
  const [markAsPaid, setMarkAsPaid] = useState(false);
  const [paidTransactionId, setPaidTransactionId] = useState("");
  const [placingId, setPlacingId] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const params = useMemo(
    () => ({
      page: page + 1,
      limit: rowsPerPage,
      search,
      status,
      orderDateFrom,
      orderDateTo,
      paymentMode,
    }),
    [page, rowsPerPage, search, status, orderDateFrom, orderDateTo, paymentMode]
  );

  const fetchRows = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/api/future-orders", { params, signal });
      setRows(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total || 0));
    } catch (err) {
      if (err?.code === "ERR_CANCELED" || axios.isCancel?.(err)) return;
      console.error("Failed to load future orders", err);
      setError(err?.response?.data?.message || "Failed to load future orders.");
      setRows([]);
      setTotal(0);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRows(controller.signal);
    return () => controller.abort();
  }, [fetchRows]);

  const placeOrderNow = async () => {
    if (!confirmOrder?._id) return;
    setPlacingId(confirmOrder._id);
    setError("");
    try {
      await api.post(`/api/future-orders/${confirmOrder._id}/place`, {
        markAsPaid: markAsPaid && canMarkAsPaid(confirmOrder),
        transactionId: markAsPaid ? paidTransactionId.trim() : "",
      });
      setConfirmOrder(null);
      setMarkAsPaid(false);
      setPaidTransactionId("");
      await fetchRows();
    } catch (err) {
      console.error("Failed to place future order", err);
      const response = err?.response?.data;
      const detail = typeof response?.error === "string" ? response.error : "";
      const message = String(response?.message || "").trim();
      setError(
        (message && message !== "Failed to place future order." ? message : detail) ||
          message ||
          "Failed to place future order."
      );
    } finally {
      setPlacingId("");
    }
  };

  const deleteFutureOrder = async () => {
    if (!deleteOrder?._id) return;
    setDeletingId(deleteOrder._id);
    setError("");
    try {
      await api.delete(`/api/future-orders/${deleteOrder._id}`);
      setDeleteOrder(null);
      await fetchRows();
    } catch (err) {
      console.error("Failed to delete future order", err);
      setError(err?.response?.data?.message || "Failed to delete future order.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <Box sx={{ minHeight: "calc(100vh - 64px)", bgcolor: "#f6f8fb", p: { xs: 1.5, md: 3 } }}>
      <Paper elevation={0} sx={{ border: "1px solid #dbe5ec", borderRadius: 2, overflow: "hidden" }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", md: "center" }}
          gap={2}
          sx={{ p: 2.5, borderBottom: "1px solid #e5edf3" }}
        >
          <Box>
            <Typography variant="overline" sx={{ color: "#0369a1", fontWeight: 700 }}>
              Orders
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, color: "#0f172a" }}>
              Future Orders
            </Typography>
          </Box>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            flexWrap="wrap"
            useFlexGap
            sx={{ minWidth: { md: 720 } }}
          >
            <TextField
              size="small"
              label="Search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              sx={{ flex: { xs: "1 1 100%", sm: "1 1 220px" } }}
            />
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(0);
                }}
              >
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="placed">Placed</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
                <MenuItem value="all">All</MenuItem>
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Order Date From"
              type="date"
              value={orderDateFrom}
              onChange={(event) => {
                setOrderDateFrom(event.target.value);
                setPage(0);
              }}
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: 170 }}
            />
            <TextField
              size="small"
              label="Order Date To"
              type="date"
              value={orderDateTo}
              onChange={(event) => {
                setOrderDateTo(event.target.value);
                setPage(0);
              }}
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: 170 }}
            />
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Payment Mode</InputLabel>
              <Select
                label="Payment Mode"
                value={paymentMode}
                onChange={(event) => {
                  setPaymentMode(event.target.value);
                  setPage(0);
                }}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="Prepaid">Prepaid</MenuItem>
                <MenuItem value="Partial Paid">Partial Paid</MenuItem>
                <MenuItem value="COD">COD</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </Stack>

        {error ? <Alert severity="error" sx={{ m: 2 }}>{error}</Alert> : null}

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "#f8fafc" }}>
                <TableCell>Future Date</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Products</TableCell>
                <TableCell>Payment</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Address</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Created By</TableCell>
                <TableCell>Order Date</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={11} align="center" sx={{ py: 5 }}>
                    <CircularProgress size={28} />
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} align="center" sx={{ py: 5, color: "text.secondary" }}>
                    No future orders found.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row._id} hover>
                    <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 700 }}>{formatDate(row.scheduledDate)}</TableCell>
                    <TableCell>{row.customerName || "-"}</TableCell>
                    <TableCell>{row.phoneNumber || "-"}</TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>{productSummary(row.cartItems)}</TableCell>
                    <TableCell>
                      <Stack spacing={0.25}>
                        <Typography variant="body2">{row.paymentMode || "-"}</Typography>
                        {row.transactionId ? (
                          <Typography variant="caption" color="text.secondary">
                            Txn: {row.transactionId}
                          </Typography>
                        ) : null}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{formatCurrency(row.orderTotal)}</TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>{addressSummary(row.shippingAddress)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={row.status || "pending"}
                        color={row.status === "placed" ? "success" : row.status === "cancelled" ? "error" : "warning"}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>{row.createdBy || "-"}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(row.createdAt)}</TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.75} justifyContent="flex-end" alignItems="center">
                        <Button
                          size="small"
                          variant="contained"
                          disabled={row.status !== "pending" || placingId === row._id}
                          onClick={() => {
                            setConfirmOrder(row);
                            setMarkAsPaid(false);
                            // A saved transaction belongs to the earlier
                            // partial advance. Settlement must always start
                            // with a new reference.
                            setPaidTransactionId("");
                          }}
                          sx={{ whiteSpace: "nowrap", textTransform: "none" }}
                        >
                          {placingId === row._id ? "Placing..." : "Place Order"}
                        </Button>
                        <Tooltip title="Delete order">
                          <span>
                            <IconButton
                              size="small"
                              color="error"
                              aria-label="Delete order"
                              disabled={row.status === "processing" || deletingId === row._id}
                              onClick={() => setDeleteOrder(row)}
                              sx={{
                                border: "1px solid #fecaca",
                                bgcolor: "#fff7f7",
                                "&:hover": { bgcolor: "#fee2e2" },
                              }}
                            >
                              {deletingId === row._id ? <CircularProgress size={18} color="inherit" /> : <DeleteOutlineIcon fontSize="small" />}
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={total}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(parseInt(event.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </Paper>

      <Dialog
        open={Boolean(confirmOrder)}
        onClose={() => {
          if (placingId) return;
          setConfirmOrder(null);
          setMarkAsPaid(false);
          setPaidTransactionId("");
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Place future order?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to place this order on Shopify now?
          </Typography>
          {confirmOrder ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
              {confirmOrder.customerName || "Customer"} • {formatCurrency(confirmOrder.orderTotal)}
            </Typography>
          ) : null}
          {confirmOrder && canMarkAsPaid(confirmOrder) ? (
            <Box sx={{ mt: 1.5 }}>
              <FormControlLabel
                sx={{ alignItems: "flex-start" }}
                control={
                  <Checkbox
                    checked={markAsPaid}
                    disabled={Boolean(placingId)}
                    onChange={(event) => setMarkAsPaid(event.target.checked)}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">Mark as paid</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Shopify financial status will be paid for this placed order.
                    </Typography>
                  </Box>
                }
              />
              {markAsPaid ? (
                <Stack spacing={1} sx={{ mt: 1 }}>
                  {String(confirmOrder?.paymentMode || "").toLowerCase() === "partial paid" && Number(confirmOrder?.partialPaidAmount || 0) > 0 ? (
                    <Alert severity="info" variant="outlined">
                      Advance received: {formatCurrency(confirmOrder.partialPaidAmount)}
                      {confirmOrder.transactionId ? ` · ${confirmOrder.transactionId}` : ""}. Enter only the new settlement reference below.
                    </Alert>
                  ) : null}
                  <TextField
                    fullWidth
                    size="small"
                    label="Settlement transaction ID (optional)"
                    value={paidTransactionId}
                    disabled={Boolean(placingId)}
                    onChange={(event) => setPaidTransactionId(event.target.value)}
                    helperText="If blank, a new manual settlement reference will be generated."
                  />
                </Stack>
              ) : null}
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button
            disabled={Boolean(placingId)}
            onClick={() => {
              setConfirmOrder(null);
              setMarkAsPaid(false);
              setPaidTransactionId("");
            }}
          >
            No
          </Button>
          <Button variant="contained" disabled={Boolean(placingId)} onClick={placeOrderNow}>
            {placingId ? <CircularProgress size={18} /> : "Yes"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(deleteOrder)}
        onClose={() => {
          if (deletingId) return;
          setDeleteOrder(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete future order?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Would you like to delete this order?
          </Typography>
          {deleteOrder ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
              {deleteOrder.customerName || "Customer"} • {formatCurrency(deleteOrder.orderTotal)}
            </Typography>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button disabled={Boolean(deletingId)} onClick={() => setDeleteOrder(null)}>
            Cancel
          </Button>
          <Button color="error" variant="contained" disabled={Boolean(deletingId)} onClick={deleteFutureOrder}>
            {deletingId ? <CircularProgress size={18} color="inherit" /> : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
