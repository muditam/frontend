import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import { readAgentReturnsUser, returnsProvenance } from "../utils/agentReturnsState";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const api = axios.create({ baseURL: API_BASE, withCredentials: true });

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const initials = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "—";

const shipmentStatusStyle = (status = "") => {
  const normalized = String(status).trim().toLowerCase();
  if (normalized === "rto delivered") {
    return {
      color: "#087A55",
      bgcolor: "#E7F7F0",
      borderColor: "#B7E8D4",
    };
  }
  return {
    color: "#B54708",
    bgcolor: "#FFF4E5",
    borderColor: "#FFD8A8",
  };
};

const filterLabels = {
  all: "All RTO orders",
  delivered: "RTO Delivered",
  non_delivered: "RTO in progress",
};

const emptyStateLabels = {
  all: "No RTO orders found",
  delivered: "No RTO Delivered orders found",
  non_delivered: "No RTO orders in progress",
};

const LoadingRows = () =>
  Array.from({ length: 6 }).map((_, index) => (
    <TableRow key={index}>
      {Array.from({ length: 5 }).map((__, cellIndex) => (
        <TableCell key={cellIndex}>
          <Skeleton width={cellIndex === 3 ? 150 : 90} />
        </TableCell>
      ))}
    </TableRow>
  ));

const LoadingCards = () =>
  Array.from({ length: 4 }).map((_, index) => (
    <Paper key={index} variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
      <Stack spacing={1.25}>
        <Stack direction="row" justifyContent="space-between">
          <Skeleton width={90} />
          <Skeleton width={110} />
        </Stack>
        <Skeleton width="55%" />
        <Skeleton width="85%" />
        <Skeleton width="65%" />
      </Stack>
    </Paper>
  ));

const ReturnDeliveredOrders = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkedAt, setCheckedAt] = useState("");
  const [statusGroup, setStatusGroup] = useState("all");
  const [source, setSource] = useState(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const requestSequence = useRef(0);
  const activeRequest = useRef(null);
  const compactLayout = useMediaQuery("(max-width:1099px)");

  const user = readAgentReturnsUser();
  const agentName = user?.fullName || "";
  const provenance = returnsProvenance(source);

  const fetchData = async (
    selectedPage = page,
    limit = rowsPerPage,
    group = statusGroup,
    refresh = false
  ) => {
    if (!agentName || sessionExpired) return;
    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/api/rto-delivered", {
        signal: controller.signal,
        params: {
          page: selectedPage + 1,
          limit,
          statusGroup: group,
          ...(refresh ? { refresh: 1 } : {}),
        },
      });
      if (requestId !== requestSequence.current) return;

      const nextTotal = Math.max(0, Number(response.data.total) || 0);
      const lastPage = Math.max(0, Math.ceil(nextTotal / limit) - 1);
      if (selectedPage > lastPage) {
        setPage(lastPage);
        await fetchData(lastPage, limit, group, refresh);
        return;
      }

      setRows(Array.isArray(response.data.data) ? response.data.data : []);
      setTotal(nextTotal);
      setSource({ source: response.data.source, sourceCounts: response.data.sourceCounts, data: response.data.data || [] });
      setCheckedAt(response.data.checkedAt || "");
    } catch (requestError) {
      if (
        controller.signal.aborted ||
        requestId !== requestSequence.current ||
        axios.isCancel(requestError)
      ) {
        return;
      }
      console.error("Failed to load RTO orders", requestError);
      if (requestError?.response?.status === 401) {
        try { sessionStorage.removeItem('user'); } catch { /* Storage unavailable. */ }
        setSessionExpired(true);
      }
      setSource(null);
      setRows([]);
      setTotal(0);
      setCheckedAt("");
      setError(
        requestError?.response?.data?.error ||
          "Could not load live shipment data from ShipTrack."
      );
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
        activeRequest.current = null;
      }
    }
  };

  useEffect(() => {
    fetchData(0, rowsPerPage, statusGroup);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentName, statusGroup]);

  useEffect(
    () => () => {
      requestSequence.current += 1;
      activeRequest.current?.abort();
    },
    []
  );

  const handleChangePage = (_event, newPage) => {
    setPage(newPage);
    fetchData(newPage, rowsPerPage, statusGroup);
  };

  const handleChangeRowsPerPage = (event) => {
    const newSize = parseInt(event.target.value, 10);
    setRowsPerPage(newSize);
    setPage(0);
    fetchData(0, newSize, statusGroup);
  };

  if (!agentName || sessionExpired) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning" action={<Button href="/login" color="inherit">Sign in</Button>}>
          Your session is unavailable or expired. Please sign in again.
        </Alert>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F5F7FB",
        px: { xs: 1.5, sm: 2.5, lg: 3.5 },
        py: { xs: 2, md: 3 },
      }}
    >
      <Paper
        elevation={0}
        sx={{
          mb: 2.5,
          p: { xs: 2, md: 2.5 },
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          background:
            "linear-gradient(135deg, #FFFFFF 0%, #F5FAFF 55%, #EEF6FF 100%)",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ xs: "stretch", md: "center" }}
          justifyContent="space-between"
          spacing={2}
        >
          <Stack direction="row" spacing={1.75} alignItems="center">
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: 2.25,
                display: "grid",
                placeItems: "center",
                color: "#FFFFFF",
                bgcolor: "#16213E",
                boxShadow: "0 8px 20px rgba(22, 33, 62, 0.18)",
                flexShrink: 0,
              }}
            >
              <LocalShippingOutlinedIcon />
            </Box>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography
                  variant="h5"
                  sx={{ fontWeight: 750, color: "#17233C", letterSpacing: "-0.02em" }}
                >
                  My RTO Orders
                </Typography>
                {loading ? (
                  <Chip
                    size="small"
                    label="Checking shipment data"
                    sx={{
                      color: "#475569",
                      bgcolor: "#F1F5F9",
                      fontWeight: 650,
                    }}
                  />
                ) : error ? (
                  <Chip
                    size="small"
                    icon={<ErrorOutlineOutlinedIcon />}
                    label="Shipment data unavailable"
                    sx={{
                      color: "#B42318",
                      bgcolor: "#FEF3F2",
                      fontWeight: 650,
                      "& .MuiChip-icon": { color: "#B42318" },
                    }}
                  />
                ) : (
                  <Chip
                    size="small"
                    label={provenance.label}
                    color={provenance.color}
                    variant="outlined"
                  />
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                {agentName} · Track returned shipments and courier updates
              </Typography>
              {checkedAt && !loading && !error && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 0.25 }}
                >
                  Data retrieved {new Date(checkedAt).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Typography>
              )}
            </Box>
          </Stack>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.25}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Paper
              elevation={0}
              sx={{
                minWidth: { xs: "100%", sm: 158 },
                height: 56,
                px: 1.5,
                borderRadius: 2,
                border: "1px solid #D8E2F0",
                bgcolor: "rgba(255, 255, 255, 0.9)",
                display: "flex",
                alignItems: "center",
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.1}>
                <Avatar
                  sx={{
                    width: 34,
                    height: 34,
                    bgcolor: "#EEF2FF",
                    color: "#4F46E5",
                  }}
                >
                  <Inventory2OutlinedIcon sx={{ fontSize: 18 }} />
                </Avatar>
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", lineHeight: 1.15 }}
                  >
                    {filterLabels[statusGroup]}
                  </Typography>
                  <Typography
                    variant="h6"
                    sx={{ fontWeight: 750, color: "#17233C", lineHeight: 1.25 }}
                  >
                    {loading ? <Skeleton width={34} /> : total.toLocaleString("en-IN")}
                  </Typography>
                </Box>
              </Stack>
            </Paper>
            <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 210 } }}>
              <InputLabel id="rto-status-group-label">Shipment status</InputLabel>
              <Select
                labelId="rto-status-group-label"
                label="Shipment status"
                value={statusGroup}
                onChange={(event) => {
                  setPage(0);
                  setStatusGroup(event.target.value);
                }}
                sx={{ bgcolor: "#FFFFFF", borderRadius: 2 }}
              >
                <MenuItem value="all">All RTO orders</MenuItem>
                <MenuItem value="delivered">RTO Delivered</MenuItem>
                <MenuItem value="non_delivered">RTO in progress</MenuItem>
              </Select>
            </FormControl>
            <Tooltip title="Refresh ShipTrack data">
              <span>
                <Button
                  variant="outlined"
                  startIcon={<RefreshRoundedIcon />}
                  disabled={loading}
                  onClick={() => fetchData(page, rowsPerPage, statusGroup, true)}
                  sx={{
                    height: 40,
                    px: 2,
                    borderRadius: 2,
                    textTransform: "none",
                    fontWeight: 650,
                    color: "#17233C",
                    borderColor: "#CBD5E1",
                    bgcolor: "#FFFFFF",
                  }}
                >
                  Refresh
                </Button>
              </span>
            </Tooltip>
          </Stack>
        </Stack>
      </Paper>

      {error && !loading && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2.5 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => fetchData(page, rowsPerPage, statusGroup, true)}
            >
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          overflow: "hidden",
        }}
      >
        {compactLayout ? (
          <Box
            sx={{
              p: { xs: 1.25, sm: 2 },
              minHeight: 320,
              maxHeight: "calc(100vh - 340px)",
              overflowY: "auto",
            }}
          >
            <Stack spacing={1.25}>
              {loading ? (
                <LoadingCards />
              ) : rows.length ? (
                rows.map((row, index) => (
                  <Paper
                    key={`${row.order_id}-${index}`}
                    variant="outlined"
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: 2.5,
                      borderColor: "#E2E8F0",
                      bgcolor: "#FFFFFF",
                    }}
                  >
                    <Stack spacing={1.35}>
                      <Stack
                        direction="row"
                        alignItems="flex-start"
                        justifyContent="space-between"
                        spacing={1}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="subtitle2"
                            sx={{ fontWeight: 800, color: "#2457D6" }}
                          >
                            {row.orderId || `#${row.order_id}`}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatDate(row.order_date)}
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={row.shipment_status || "Unknown"}
                          sx={{
                            ...shipmentStatusStyle(row.shipment_status),
                            fontWeight: 700,
                            borderRadius: 1.5,
                            maxWidth: "58%",
                          }}
                        />
                      </Stack>

                      <Stack direction="row" alignItems="center" spacing={1}>
                        {row.shipmentStatusSource === "historical_lms" && (
                          <Typography variant="caption" color="warning.main">Historical LMS data · current tracking unavailable</Typography>
                        )}
                        <Avatar
                          sx={{
                            width: 32,
                            height: 32,
                            fontSize: "0.72rem",
                            fontWeight: 750,
                            bgcolor: "#EAF0FA",
                            color: "#3A5276",
                          }}
                        >
                          {initials(row.customerName)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                            {row.customerName || "—"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {row.phone || "—"}
                          </Typography>
                        </Box>
                      </Stack>

                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          Product
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{ overflowWrap: "anywhere", color: "#334155" }}
                        >
                          {row.productOrdered || "—"}
                        </Typography>
                      </Box>

                      <Divider />
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        justifyContent="space-between"
                        spacing={1.25}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="caption" color="text.secondary">
                            Tracking
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{ fontFamily: "monospace", overflowWrap: "anywhere" }}
                          >
                            {row.tracking_number || "—"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {row.carrier_title || "Carrier unavailable"}
                          </Typography>
                        </Box>
                        <Box sx={{ textAlign: { xs: "left", sm: "right" } }}>
                          <Typography variant="caption" color="text.secondary">
                            {row.paymentStatus || "Payment unavailable"}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 800 }}>
                            {row.totalPrice != null ? currency.format(row.totalPrice) : "—"}
                          </Typography>
                        </Box>
                      </Stack>
                    </Stack>
                  </Paper>
                ))
              ) : !error ? (
                <Stack
                  alignItems="center"
                  justifyContent="center"
                  spacing={1}
                  sx={{ minHeight: 260, px: 2, textAlign: "center", color: "#64748B" }}
                >
                  <Avatar sx={{ width: 54, height: 54, bgcolor: "#F1F5F9", color: "#64748B" }}>
                    <LocalShippingOutlinedIcon />
                  </Avatar>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#334155" }}>
                    {emptyStateLabels[statusGroup]}
                  </Typography>
                  <Typography variant="body2">
                    ShipTrack does not currently have matching shipments for this agent.
                  </Typography>
                </Stack>
              ) : null}
            </Stack>
          </Box>
        ) : (
        <TableContainer sx={{ maxHeight: "calc(100vh - 340px)", minHeight: 320 }}>
          <Table stickyHeader sx={{ minWidth: 760, tableLayout: "fixed" }}>
            <TableHead>
              <TableRow>
                {[
                  "Order",
                  "Shipment",
                  "Customer",
                  "Product",
                  "Payment",
                ].map((heading) => (
                  <TableCell
                    key={heading}
                    sx={{
                      bgcolor: "#F8FAFC",
                      color: "#64748B",
                      fontSize: "0.72rem",
                      fontWeight: 750,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      borderBottom: "1px solid #E2E8F0",
                      whiteSpace: "nowrap",
                      py: 1.75,
                    }}
                  >
                    {heading}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <LoadingRows />
              ) : rows.length ? (
                rows.map((row, index) => (
                  <TableRow
                    hover
                    key={`${row.order_id}-${index}`}
                    sx={{
                      "&:last-child td": { borderBottom: 0 },
                      "& .MuiTableCell-root": { py: 1.6, borderColor: "#EDF1F6" },
                    }}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 750, color: "#2457D6" }}>
                        {row.orderId || `#${row.order_id}`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(row.order_date)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ width: 190 }}>
                      {row.shipmentStatusSource === "historical_lms" && (
                        <Typography variant="caption" color="warning.main" sx={{ display: "block" }}>Historical LMS data · current tracking unavailable</Typography>
                      )}
                      <Chip
                        size="small"
                        variant="outlined"
                        label={row.shipment_status || "Unknown"}
                        sx={{
                          ...shipmentStatusStyle(row.shipment_status),
                          fontWeight: 700,
                          borderRadius: 1.5,
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          display: "block",
                          mt: 0.75,
                          color: "#475569",
                          fontFamily: "monospace",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {row.tracking_number || "—"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.carrier_title || "Carrier unavailable"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Avatar
                          sx={{
                            width: 30,
                            height: 30,
                            fontSize: "0.72rem",
                            fontWeight: 750,
                            bgcolor: "#EAF0FA",
                            color: "#3A5276",
                          }}
                        >
                          {initials(row.customerName)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                            {row.customerName || "—"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {row.phone || "—"}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ width: "30%" }}>
                      <Tooltip title={row.productOrdered || ""} placement="top-start">
                        <Typography
                          variant="body2"
                          sx={{
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {row.productOrdered || "—"}
                        </Typography>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {row.paymentStatus || "—"}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 750, mt: 0.25 }}>
                        {row.totalPrice != null ? currency.format(row.totalPrice) : "—"}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))
              ) : !error ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ border: 0 }}>
                    <Stack
                      alignItems="center"
                      justifyContent="center"
                      spacing={1}
                      sx={{ minHeight: 250, color: "#64748B" }}
                    >
                      <Avatar sx={{ width: 54, height: 54, bgcolor: "#F1F5F9", color: "#64748B" }}>
                        <LocalShippingOutlinedIcon />
                      </Avatar>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#334155" }}>
                        {emptyStateLabels[statusGroup]}
                      </Typography>
                      <Typography variant="body2">
                        ShipTrack does not currently have matching shipments for this agent.
                      </Typography>
                    </Stack>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </TableContainer>
        )}

        {!error && (
          <TablePagination
            component="div"
            count={total}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[25, 50, 100]}
            labelRowsPerPage="Rows per page"
            sx={{ borderTop: "1px solid #E2E8F0", bgcolor: "#FFFFFF" }}
          />
        )}
      </Paper>
    </Box>
  );
};

export default ReturnDeliveredOrders;
