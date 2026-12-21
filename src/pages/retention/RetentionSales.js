import { isCustomerDeliveredStatus } from "../../utils/shipmentDelivery";
import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Button,
  Divider,
  TextField,
  Typography,
  MenuItem,
  Select,
  FormControl,
  FormHelperText,
  Checkbox,
  ListItemText,
  Drawer,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  InputLabel,
  CircularProgress,
  IconButton,
  Chip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import { Delete, AddCircle } from "@mui/icons-material";
import axios from "axios";
import TuneIcon from "@mui/icons-material/Tune";

const API_BASE = (
  process.env.REACT_APP_API_BASE_URL ||
  "https://muditamleads-14f32a10d7f7.herokuapp.com"
).replace(/\/+$/, "");
const api = axios.create({ baseURL: API_BASE, withCredentials: true });

const isCancelledSale = (sale = {}) =>
  sale.isCancelled === true ||
  (Array.isArray(sale.orderStatusTags) && sale.orderStatusTags.includes("Cancelled"));

const productSearchText = (products) => {
  const values = Array.isArray(products) ? products : [products];
  return values
    .flatMap((product) => {
      if (!product || typeof product !== "object") return [product];
      return [product.title, product.name, product.productName, product.variantTitle, product.sku];
    })
    .filter(Boolean)
    .join(" ");
};

// Mirrors the backend's diagnosticProductPattern in
// routes/retentionSalesRoutes.js so "Test Included" agrees with Team Bookings.
const DIAGNOSTIC_TEST_PATTERN = new RegExp(
  "blood[\\s\\W_]*test|lab(?:oratory)?[\\s\\W_]*test|pathology(?:[\\s\\W_]*(?:test|panel|profile))?|" +
  "diagnostic[\\s\\W_]*(?:test|panel|profile)|hba1c|glycated[\\s\\W_]*ha?emoglobin|" +
  "full[\\s\\W_]*body|whole[\\s\\W_]*body|(?:body|health)[\\s\\W_]*(?:check[\\s\\W_]*up|screen(?:ing)?)|" +
  "(?:complete|comprehensive)[\\s\\W_]*(?:body|health)[\\s\\W_]*(?:check[\\s\\W_]*up|screen(?:ing)?)",
  "i"
);

const includesDiagnosticTest = (products) => DIAGNOSTIC_TEST_PATTERN.test(productSearchText(products));


const productOptions = [
  "KJF",
  "SDP",
  "VKR",
  "L-Fx",
  "S&S",
  "CPV",
  "HDP",
  "PF",
  "PGut",
  "Shilajit",
  "Kit",
  "Blood Test",
];


const dosageOptions = ["10-Days", "20-Days", "30-Days", "60-Days", "90-Days"];
const paymentModes = [
  "Partial Paid",
  "Razorpay",
  "COD",
  "UPI",
  "Bank Transfer",
];
const shipmentStatusOptions = [
  "Delivered",
  "In Transit",
  "Out for delivery",
  "RTO",
  "RTO Delivered",
  "Shipment Booked",
  "OFP",
  "Undelivered",
  "Others",
];

const shipmentColor = (status) => {
  const value = String(status || "").toLowerCase();
  if (!value || value === "not available") return "default";
  if (value.includes("undelivered") || value.includes("failed") || value.includes("cancel")) return "error";
  if (value.includes("rto")) return "warning";
  if (value.includes("transit") || value.includes("out for") || value.includes("ofd")) return "info";
  if (isCustomerDeliveredStatus(status)) return "success";
  return "default";
};


const RetentionSales = ({ inactiveAgentsOnly = false }) => {
  // Only the active cursor page is held in the browser.
  const [allSales, setAllSales] = useState([]);
  const [displayedSales, setDisplayedSales] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [pageCursors, setPageCursors] = useState([null]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [editedSales, setEditedSales] = useState({});
  const [savingStatus, setSavingStatus] = useState({});
  const [saleErrors, setSaleErrors] = useState({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [shipmentStatusError, setShipmentStatusError] = useState("");
  const [inactiveAgentOptions, setInactiveAgentOptions] = useState([]);
  const [inactiveAgentsLoading, setInactiveAgentsLoading] = useState(inactiveAgentsOnly);
  const [inactiveAgentsError, setInactiveAgentsError] = useState("");
  const [inactiveAgentsRetry, setInactiveAgentsRetry] = useState(0);
  const [totalLeadsCount, setTotalLeadsCount] = useState(null);
  const [salesLoadError, setSalesLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const shipmentRequestId = useRef(0);
  const fetchRequestId = useRef(0);
  const salesAbortController = useRef(null);
  const [activeFilters, setActiveFilters] = useState({
    dateFrom: "", dateTo: "", name: "", contactNumber: "", orderCreatedBy: "", productsOrdered: [],
    dosageOrdered: "", modeOfPayment: "", shipmentStatus: [],
  });
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    name: "",
    contactNumber: "",
    orderCreatedBy: "",
    productsOrdered: [],
    dosageOrdered: "",
    modeOfPayment: "",
    shipmentStatus: [],
  });


  const loggedInUser = JSON.parse(sessionStorage.getItem("user")); 
  const allSalesRef = useRef(allSales);
  allSalesRef.current = allSales;


  const filterVisiblePage = (salesData, selectedFilters) => salesData.filter((sale) => (
    !selectedFilters.shipmentStatus.length || selectedFilters.shipmentStatus.some((status) =>
      status === "Others"
        ? !["Delivered", "In Transit", "Out for delivery", "RTO", "RTO Delivered", "Undelivered"].includes(sale.shipway_status)
        : sale.shipway_status === status
    )
  ));

  const fetchSales = async ({ cursor = null, filtersToApply = activeFilters, pageIndex = 0, pageSize = rowsPerPage, resetPagination = false } = {}) => {
    const requestId = ++fetchRequestId.current;
    salesAbortController.current?.abort();
    const controller = new AbortController();
    salesAbortController.current = controller;
    setLoading(true);
    setSalesLoadError("");
    if (inactiveAgentsOnly && !cursor) setTotalLeadsCount(null);
    try {
      const params = {
        limit: pageSize,
        shipmentMode: "local",
        ...(inactiveAgentsOnly ? { inactiveAgentsOnly: "true" } : {}),
        ...(cursor ? { cursor } : {}),
        ...(!inactiveAgentsOnly && loggedInUser?.role === "Retention Agent" ? { orderCreatedBy: loggedInUser.fullName } : {}),
        ...(filtersToApply.dateFrom ? { dateFrom: filtersToApply.dateFrom } : {}),
        ...(filtersToApply.dateTo ? { dateTo: filtersToApply.dateTo } : {}),
        ...(filtersToApply.name ? { name: filtersToApply.name } : {}),
        ...(filtersToApply.contactNumber ? { contactNumber: filtersToApply.contactNumber } : {}),
        ...(filtersToApply.orderCreatedBy ? { orderCreatedBy: filtersToApply.orderCreatedBy } : {}),
        ...(filtersToApply.dosageOrdered ? { dosageOrdered: filtersToApply.dosageOrdered } : {}),
        ...(filtersToApply.modeOfPayment ? { modeOfPayment: filtersToApply.modeOfPayment } : {}),
        ...(filtersToApply.productsOrdered.length ? { productsOrdered: filtersToApply.productsOrdered } : {}),
        ...(filtersToApply.shipmentStatus.length ? { shipmentStatus: filtersToApply.shipmentStatus } : {}),
      };
      const response = await api.get("/api/retention-sales/page", {
        params, timeout: 12000, signal: controller.signal,
      });
      const result = response.data;
      if (requestId !== fetchRequestId.current) return;
      if (Number.isSafeInteger(result?.totalLeadsCount) && result.totalLeadsCount >= 0) {
        setTotalLeadsCount(result.totalLeadsCount);
      } else if (inactiveAgentsOnly && !cursor) {
        setTotalLeadsCount(Array.isArray(result?.items) && result.items.length === 0 && !result.hasMore ? 0 : null);
      }
      const data = (result?.items || []).filter((sale) => !isCancelledSale(sale));
      // An unsaved "Add New Sale" draft only exists in local state, so a
      // page/filter fetch would otherwise silently drop it. Carry it forward.
      const draftRows = allSalesRef.current.filter((sale) => sale._isNew);
      const mergedData = draftRows.length ? [...draftRows, ...data] : data;
      setAllSales(mergedData);
      // shipmentStatus is now filtered server-side against the full dataset,
      // so the page's rows are already correct; no need to wait for the
      // background shipment-status refresh before showing them.
      setDisplayedSales(mergedData);
      setNextCursor(result?.nextCursor || null);
      setHasMore(Boolean(result?.hasMore));
      setCurrentPage(pageIndex);
      setRowsPerPage(pageSize);
      if (resetPagination) setPageCursors([null]);
    } catch (error) {
      if (requestId !== fetchRequestId.current || error.code === "ERR_CANCELED") return;
      console.error("Error fetching retention sales:", error.response || error); 
      if (inactiveAgentsOnly) {
        setAllSales([]);
        setDisplayedSales([]);
        setTotalLeadsCount(null);
        setHasMore(false);
        setNextCursor(null);
        setPageCursors([null]);
        setCurrentPage(0);
        setSalesLoadError("Sales could not be loaded for these filters. Please retry.");
      } else {
        alert("Failed to load sales data. Please try again.");
      }
    } finally {
      if (requestId === fetchRequestId.current) setLoading(false);
  }
  };

  useEffect(() => {
    if (loggedInUser) {
      fetchSales();
    }
    return () => salesAbortController.current?.abort();
  }, []);

  useEffect(() => {
    if (!inactiveAgentsOnly) return undefined;
    const controller = new AbortController();
    setInactiveAgentsLoading(true);
    setInactiveAgentsError("");
    api.get("/api/retention-sales/inactive-agents", { signal: controller.signal, timeout: 7000 })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.agents) || data.agents.some((name) => typeof name !== "string" || !name.trim())) {
          throw new Error("Invalid inactive agent list response");
        }
        setInactiveAgentOptions(data.agents);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.warn("Could not load inactive retention agent options:", error.message);
        setInactiveAgentsError(error.response?.status === 403
          ? "You do not have permission to load inactive agents. Ask an admin to check your access."
          : error.response?.status === 401
            ? "Your session has expired. Sign in again to load inactive agents."
            : "Inactive agents could not be loaded. Please retry.");
      })
      .finally(() => { if (!controller.signal.aborted) setInactiveAgentsLoading(false); });
    return () => controller.abort();
  }, [inactiveAgentsOnly, inactiveAgentsRetry]);

  const handleInputChange = (e, id, field) => {
    setEditedSales((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: e.target.value,
      },
    }));
  };


  const handleSave = async (id) => {
    const sale = allSales.find((item) => item._id === id);
    if (sale && (editedSales[id] || sale._isNew)) {
      setSavingStatus((prev) => ({ ...prev, [id]: "Saving..." }));
      setSaleErrors((prev) => ({ ...prev, [id]: "" }));

      // Find the sale in the current state to check which collection it comes from.
      // Create the update payload from edited data.
      const updatePayload = sale._isNew
        ? { ...sale, ...editedSales[id] }
        : { ...editedSales[id] };
      delete updatePayload._id;
      delete updatePayload._isNew;

      if (!String(updatePayload.orderId || sale.orderId || "").trim()) {
        setSavingStatus((prev) => ({ ...prev, [id]: undefined }));
        setSaleErrors((prev) => ({ ...prev, [id]: "Order ID is required." }));
        return;
      }

      for (const [field, label] of [["amountPaid", "Amount Paid"], ["partialPayment", "Partial Payment"]]) {
        if (updatePayload[field] === undefined || updatePayload[field] === "") continue;
        const parsed = Number(updatePayload[field]);
        if (!Number.isFinite(parsed) || parsed < 0) {
          setSavingStatus((prev) => ({ ...prev, [id]: undefined }));
          setSaleErrors((prev) => ({ ...prev, [id]: `${label} must be a valid, non-negative number.` }));
          return;
        }
        updatePayload[field] = parsed;
      }

      // If this is a MyOrder record, ensure you include the source.
      if (sale && sale.source === "MyOrder") {
        updatePayload.source = "MyOrder";
      }

      try {
        const response = sale._isNew
          ? await api.post("/api/retention-sales", updatePayload)
          : await api.put(`/api/retention-sales/all/${id}`, updatePayload);

        const updatedSales = allSales.map((s) =>
          s._id === id ? { ...response.data, source: response.data.source || s.source } : s
        );
        setAllSales(updatedSales);
        setDisplayedSales(filterVisiblePage(updatedSales, activeFilters));
        setSavingStatus((prev) => ({ ...prev, [id]: "Saved" }));
        setEditedSales((prev) => {
          const updated = { ...prev };
          delete updated[id];
          return updated;
        });
        setTimeout(() => {
          setSavingStatus((prev) => ({ ...prev, [id]: undefined }));
        }, 3000);
      } catch (error) {
        console.error("Error saving sale:", error);
        const message = error.response?.data?.code === "ORDER_ID_EXISTS"
          ? "Order ID already exists."
          : error.response?.data?.message || "Could not save and verify this sale.";
        setSaleErrors((prev) => ({ ...prev, [id]: message }));
        setSavingStatus((prev) => ({ ...prev, [id]: undefined }));
      }
    }
  };


  const handleAddSale = () => {
    const draftId = `draft-${window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    const newSale = {
      _id: draftId,
      _isNew: true,
      // Use the IST calendar date (not the browser's local/UTC date) so a
      // sale made between midnight and 5:30 AM IST isn't dated "yesterday".
      date: new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split("T")[0],
      name: "",
      contactNumber: "",
      orderCreatedBy: "",
      productsOrdered: [],
      dosageOrdered: "",
      amountPaid: 0,
      modeOfPayment: "",
      orderCreatedBy: loggedInUser.fullName,
      upsellAmount: 0, // new field
      partialPayment: 0, // new field
      verificationStatus: "pending",
    };
    setAllSales((current) => [newSale, ...current]);
    setDisplayedSales((current) => [newSale, ...current]);
  };


  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const handleDelete = (id) => {
    const sale = allSales.find((item) => item._id === id);
    if (sale?._isNew) {
      // An unsaved draft only exists in local state, so there's nothing
      // persistent to lose — no confirmation needed.
      setAllSales((current) => current.filter((item) => item._id !== id));
      setDisplayedSales((current) => current.filter((item) => item._id !== id));
      setEditedSales((current) => { const next = { ...current }; delete next[id]; return next; });
      return;
    }
    setDeleteConfirm({ id, orderId: sale?.orderId || "", name: sale?.name || "" });
  };

  const confirmDeleteSale = async () => {
    if (!deleteConfirm) return;
    const { id } = deleteConfirm;
    setDeleteConfirm(null);
    try {
      await api.delete(`/api/retention-sales/${id}`);
      const updatedAllSales = allSales.filter((sale) => sale._id !== id);
      setAllSales(updatedAllSales);
      setDisplayedSales(filterVisiblePage(updatedAllSales, activeFilters));
    } catch (error) {
      console.error("Error deleting sale:", error);
      setSaleErrors((prev) => ({ ...prev, [id]: "Could not delete this sale. Please try again." }));
    }
  };


  const applyFilters = (nextFilters = filters) => {
    setActiveFilters(nextFilters);
    setPageCursors([null]);
    fetchSales({ cursor: null, filtersToApply: nextFilters, pageIndex: 0 });
  };

  const resetFilters = () => {
    const emptyFilters = {
      dateFrom: "",
      dateTo: "",
      name: "",
      contactNumber: "",
      orderCreatedBy: "",
      productsOrdered: [],
      dosageOrdered: "",
      modeOfPayment: "",
      shipmentStatus: [],
    };
    setFilters(emptyFilters);
    setActiveFilters(emptyFilters);
    setPageCursors([null]);
    fetchSales({ cursor: null, filtersToApply: emptyFilters, pageIndex: 0 });
    setFilterOpen(false)
  };

  const handleNextPage = () => {
    if (!hasMore || !nextCursor || loading) return;
    const nextPage = currentPage + 1;
    setPageCursors((current) => [...current.slice(0, nextPage), nextCursor]);
    fetchSales({ cursor: nextCursor, filtersToApply: activeFilters, pageIndex: nextPage });
  };

  const handlePreviousPage = () => {
    if (currentPage <= 0 || loading) return;
    const previousPage = currentPage - 1;
    const cursor = pageCursors[previousPage] || null;
    fetchSales({ cursor, filtersToApply: activeFilters, pageIndex: previousPage });
  };

  const handleRowsPerPageChange = (event) => {
    const pageSize = Number(event.target.value);
    if (loading || ![10, 30, 50, 100].includes(pageSize)) return;
    fetchSales({ cursor: null, pageIndex: 0, pageSize, resetPagination: true });
  };

  const currentSales = displayedSales;

  const visibleOrderIds = JSON.stringify([...new Set(allSales
    .map((sale) => String(sale.orderId || "").trim().replace(/^#/, ""))
    .filter((id) => /^[a-zA-Z0-9-]{1,64}$/.test(id)))]);
  useEffect(() => {
    const orderIds = JSON.parse(visibleOrderIds);
    if (!orderIds.length) return undefined;
    const controller = new AbortController();
    const requestId = ++shipmentRequestId.current;
    api.post("/api/retention-sales/shipment-status", { orderIds }, {
      signal: controller.signal,
      timeout: 10000,
    }).then(({ data }) => {
      if (controller.signal.aborted || requestId !== shipmentRequestId.current) return;
      const statuses = data.statuses || {};
      const mergeStatuses = (sales) => sales.map((sale) => {
        const status = statuses[String(sale.orderId || "").trim().replace(/^#/, "")];
        return status ? { ...sale, shipway_status: status } : sale;
      });
      // Keep the filter source and visible rows consistent after refreshing.
      const refreshed = mergeStatuses(allSalesRef.current);
      setAllSales(refreshed);
      setDisplayedSales(filterVisiblePage(refreshed, activeFilters));
      setShipmentStatusError("");
    }).catch((error) => {
      if (controller.signal.aborted) return;
      console.warn("Shipment refresh unavailable:", error.message);
      // The rows already shown (server-filtered on fetch) are kept as-is;
      // only their shipment-status label may be stale. Surface that instead
      // of leaving agents to assume there are simply no matching orders.
      setShipmentStatusError("Shipment status could not be refreshed. Statuses shown below may be out of date.");
    });
    return () => controller.abort();
  }, [visibleOrderIds, activeFilters]);


  const textFieldSx = {
    mb: 2,
    "& .MuiInputLabel-root": {
      top: "50%",
      transform: "translateY(-50%)",
      transition: "all 0.2s ease-in-out",
      fontSize: "0.85rem",
      paddingLeft: "8px",
    },
    "& .MuiInputLabel-root.Mui-focused, & .MuiInputLabel-root.MuiFormLabel-filled":
    {
      top: 0,
      color: "gray",
      transform: "translateY(-50%) translateX(8px)",
      paddingLeft: "8px",
      fontSize: "0.65rem",
    },
    "& .MuiOutlinedInput-root": {
      "& input": {
        padding: "4px !important",
      },
      "&.Mui-focused fieldset": { borderColor: "black" },
      "&:hover fieldset": { borderColor: "black" },
    },




  };
  const dateFieldSx = {
    marginBottom: 2,
    "& .MuiInputBase-input": { padding: "10px 12px" },
    "& .MuiInputLabel-root.Mui-focused, & .MuiInputLabel-root.MuiFormLabel-filled": {
      top: 0,
      color: "gray",
      transform: "translateY(-50%) translateX(8px)",
      paddingLeft: "8px",
      fontSize: "0.75rem",
    },
    "& .MuiOutlinedInput-root": {
      "& input": { padding: "8px !important" },
      "&.Mui-focused fieldset": { borderColor: "black" },
      "&:hover fieldset": { borderColor: "black" },
    },


  }
  const formControlSx = {
    mb: 2,
    "& .MuiInputLabel-root": {
      fontSize: "0.85rem",
      paddingLeft: "8px",
      top: "50%",
      transition: "all 0.2s ease-in-out",
      transform: "translateY(-50%)",
    },
    "& .MuiInputLabel-root.Mui-focused, & .MuiInputLabel-root.MuiFormLabel-filled": {
      top: 0,
      transform: "translateY(-50%) translateX(8px)",
      fontSize: "0.75rem",
      color: "gray",
    },
    "& .MuiOutlinedInput-root": {
      "& input": { padding: "4px !important" },
      "& .MuiSelect-select": { padding: "4px" },
      "&.Mui-focused fieldset": { borderColor: "black" },
      "&:hover fieldset": { borderColor: "black" },
    },
  };
  const styles = {
    tableCell: {
      backgroundColor: "white",
      padding: "1px 25px",
      paddingBottom: "1px",
      whiteSpace: "nowrap",
      textOverflow: "ellipsis",
      overflow: "hidden",
      maxWidth: "150px",
      fontSize: "0.65rem",
      textAlign: "center",
      borderBottom: "1px solid gray",
      height: "45px",
    },
    tableHead: {
      backgroundColor: "black",
      color: "white",
      whiteSpace: "nowrap",
      textOverflow: "ellipsis",
      textAlign: "center",
      lineHeight: "10px",
      minHeight: "25px",
      height: "25px",
    },
    tableRow: {
      backgroundColor: "#1a1a1a",
      height: "10px",
      "&:hover": {
        backgroundColor: "#2a2a2a",
      },
    },
  };


  return (
    <Box sx={{ padding: 2 }}>

      <Typography variant="h5" gutterBottom sx={{
        fontWeight: "bold",
        textAlign: "center",
        letterSpacing: "1px",
        color: "black",
        marginBottom: 2,
      }}>
        {inactiveAgentsOnly ? "Inactive Sales Sheet" : "Retention Sales"}
      </Typography>
      {!inactiveAgentsOnly && <Button
        variant="contained"
        startIcon={<AddCircle />}
        sx={{ mb: 2, backgroundColor: "black" }}
        onClick={handleAddSale}
      >
        Add New Sale
      </Button>}
      {!inactiveAgentsOnly && <Button
        variant="contained"
        sx={{ mb: 2, ml: 2, backgroundColor: "black" }}
        startIcon={<TuneIcon />}
        onClick={() => setFilterOpen(true)}
      >
        Filter
      </Button>}

      {inactiveAgentsOnly && (
        <Box component="form" aria-label="Inactive sales filters" onSubmit={(event) => {
          event.preventDefault();
          if (!loading) applyFilters(filters);
        }} sx={{
          mb: 2, p: { xs: 1.5, md: 2 }, border: "1px solid #dce3ec", borderRadius: 2,
          backgroundColor: "#f8fafc", display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(180px, 1fr))", lg: "1.4fr 1.2fr 1.2fr 1.2fr auto auto" },
          gap: 1.25, alignItems: "center",
        }}>
          <TextField size="small" label="Customer name" value={filters.name}
            onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))} />
          <TextField size="small" label="Phone number" value={filters.contactNumber}
            onChange={(e) => setFilters((prev) => ({ ...prev, contactNumber: e.target.value }))} />
          <FormControl size="small">
            <InputLabel id="inactive-sales-agent-label" shrink>Order created by</InputLabel>
            <Select labelId="inactive-sales-agent-label" label="Order created by" displayEmpty value={filters.orderCreatedBy ?? ""}
              disabled={inactiveAgentsLoading || Boolean(inactiveAgentsError)}
              onChange={(e) => setFilters((prev) => ({ ...prev, orderCreatedBy: e.target.value }))}>
              <MenuItem value="">{inactiveAgentsLoading ? "Loading agents…" : "All inactive agents"}</MenuItem>
              {inactiveAgentOptions.map((agentName) => <MenuItem key={agentName} value={agentName}>{agentName}</MenuItem>)}
            </Select>
            {!inactiveAgentsLoading && !inactiveAgentsError && inactiveAgentOptions.length === 0 && (
              <FormHelperText>No inactive agents with sales were found.</FormHelperText>
            )}
          </FormControl>
          <FormControl size="small">
            <InputLabel id="inactive-sales-shipment-label">Shipment status</InputLabel>
            <Select labelId="inactive-sales-shipment-label" label="Shipment status" multiple
              value={filters.shipmentStatus || []}
              onChange={(e) => setFilters((prev) => ({ ...prev, shipmentStatus: e.target.value }))}
              renderValue={(selected) => selected.join(", ")}>
              {shipmentStatusOptions.map((status) => <MenuItem key={status} value={status}>{status}</MenuItem>)}
            </Select>
          </FormControl>
          <Button type="submit" variant="contained" disabled={loading}
            sx={{ backgroundColor: "#17263f", minHeight: 40 }}>Search</Button>
          <Button type="button" variant="outlined" disabled={loading} onClick={resetFilters}
            sx={{ minHeight: 40, color: "#17263f", borderColor: "#cbd5e1" }}>Clear</Button>
        </Box>
      )}

      {inactiveAgentsOnly && inactiveAgentsError && (
        <Alert severity="error" sx={{ mb: 2 }} action={
          <Button color="inherit" disabled={inactiveAgentsLoading} onClick={() => {
            setInactiveAgentsLoading(true);
            setInactiveAgentsRetry((attempt) => attempt + 1);
          }}>Retry agents</Button>
        }>{inactiveAgentsError}</Alert>
      )}
      {salesLoadError && (
        <Alert severity="error" sx={{ mb: 2 }} action={
          <Button color="inherit" disabled={loading} onClick={() => fetchSales({ pageIndex: 0, resetPagination: true })}>Retry</Button>
        }>{salesLoadError}</Alert>
      )}
      {shipmentStatusError && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setShipmentStatusError("")}>
          {shipmentStatusError}
        </Alert>
      )}



      {!inactiveAgentsOnly && <Drawer
        anchor="right"
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        sx={{
          transition: "all 0.5s ease-in-out",
          "& .MuiDrawer-paper": {
            boxShadow: "0px 4px 10px rgba(0, 0, 0, 0.2)",
            borderRadius: "10px 0 0 10px",
          },
        }}
      >
        <Box sx={{ width: 250, padding: 2 }}>
          <Typography variant="h6" gutterBottom
            sx={{
              mb: 1,
              position: "sticky",
              top: 0,
              fontWeight: "bold",
              textAlign: "center",
              color: "#333",
              background: "white",
              zIndex: 10,
            }}>
            Filters
          </Typography>
          <Box
            sx={{
              height: "2px",
              backgroundColor: "#FFC107",
              mb: 2,
              borderRadius: "2px",
            }}
          />
          <Box sx={{ mb: 1 }}>

            <TextField
              label="Date From"
              type="date"
              fullWidth
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))
              }
              InputLabelProps={{ shrink: true }}
              sx={dateFieldSx}
            />
            <TextField
              label="Date To"
              type="date"
              fullWidth
              value={filters.dateTo}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, dateTo: e.target.value }))
              }
              InputLabelProps={{ shrink: true }}
              sx={dateFieldSx}
            />
            <TextField
              label="Name"
              fullWidth
              value={filters.name}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, name: e.target.value }))
              }
              sx={textFieldSx}
            />
            <TextField
              label="Contact No"
              fullWidth
              value={filters.contactNumber}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, contactNumber: e.target.value }))
              }
              sx={textFieldSx}
            />
            <FormControl fullWidth sx={formControlSx}>
              <InputLabel id="products-ordered-label">
                Products Ordered
              </InputLabel>
              <Select
                label="Products Ordered"
                multiple
                value={filters.productsOrdered || []}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    productsOrdered: e.target.value,
                  }))
                }
                renderValue={(selected) => selected.join(", ")}
              >
                {productOptions.map((product) => (
                  <MenuItem key={product} value={product}>
                    <Checkbox
                      checked={filters.productsOrdered.includes(product)}
                    />
                    <ListItemText primary={product} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth sx={formControlSx}>
              <InputLabel id="dosage-ordered-label">
                Dosage Ordered
              </InputLabel>
              <Select
                label="Dosage Ordered"
                value={filters.dosageOrdered}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    dosageOrdered: e.target.value,
                  }))
                }
              >
                {dosageOptions.map((dosage) => (
                  <MenuItem key={dosage} value={dosage}>
                    {dosage}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth sx={formControlSx}>
              <InputLabel id="mode-of-payment-label">
                Mode of Payment
              </InputLabel>
              <Select
                label="Mode of Payment"
                value={filters.modeOfPayment}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    modeOfPayment: e.target.value,
                  }))
                }
              >
                {paymentModes.map((mode) => (
                  <MenuItem key={mode} value={mode}>
                    {mode}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth sx={formControlSx}>
              <InputLabel id="shipment-status-label">Shipment Status</InputLabel>
              <Select
                label="Shipment Status"
                multiple
                value={filters.shipmentStatus || []}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    shipmentStatus: e.target.value,
                  }))
                }
                renderValue={(selected) => selected.join(", ")}
              >
                {shipmentStatusOptions.map((status) => (
                  <MenuItem key={status} value={status}>
                    <Checkbox checked={filters.shipmentStatus.includes(status)} />
                    <ListItemText primary={status} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          <Button
            variant="contained"
            fullWidth
            onClick={() => {
              applyFilters(filters);
              setFilterOpen(false);
            }}
            sx={{
              marginBottom: 1,
              backgroundColor: "black",
              transition: "background-color 0.2s ease-in-out",
              "&:hover": {
                backgroundColor: "#333",
              },
            }}
          >
            Apply Filters
          </Button>
          <Button variant="outlined" fullWidth onClick={resetFilters} sx={{
            marginBottom: 1,
            color: "black",
            borderColor: "black",
            transition: "all 0.2s ease-in-out",
            "&:hover": {
              borderColor: "#333",
              color: "#333",
            },
          }}>
            Reset Filters
          </Button>
        </Box>
      </Drawer>}


      <TableContainer component={Paper} sx={inactiveAgentsOnly ? {
        overflowX: "auto",
        border: "1px solid #dce3ec", borderRadius: 3,
        boxShadow: "0 8px 24px rgba(15, 35, 65, 0.08)",
        "&::-webkit-scrollbar": { height: 9, width: 9 },
        "&::-webkit-scrollbar-thumb": { backgroundColor: "#c5d0df", borderRadius: 8 },
      } : { maxHeight: 1000 }}>
        <Table stickyHeader aria-label={inactiveAgentsOnly ? "inactive retention sales" : "retention sales table"}
          sx={inactiveAgentsOnly ? { minWidth: 1500, tableLayout: "auto" } : undefined}>
          <TableHead sx={inactiveAgentsOnly ? { "& .MuiTableCell-head": {
            backgroundColor: "#17263f", color: "#fff", fontWeight: 700, fontSize: "0.78rem",
            letterSpacing: "0.035em", textTransform: "uppercase", py: 1.6, px: 1.5,
            borderBottom: "none", whiteSpace: "nowrap",
          } } : styles.tableHead}>
            <TableRow>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 125 } : styles.tableHead}>Date</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 180 } : styles.tableHead}>{inactiveAgentsOnly ? "Customer" : "Name *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 145 } : styles.tableHead}>{inactiveAgentsOnly ? "Phone" : "Contact No *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 220 } : styles.tableHead}>{inactiveAgentsOnly ? "Products" : "Products Ordered *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 100 } : styles.tableHead}>Test Included</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 130 } : styles.tableHead}>{inactiveAgentsOnly ? "Dosage" : "Dosage Ordered *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 130 } : styles.tableHead}>{inactiveAgentsOnly ? "Amount Paid" : "Amount Paid *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 120 } : styles.tableHead}>Partial Payment</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 145 } : styles.tableHead}>{inactiveAgentsOnly ? "Payment Mode" : "Mode of Payment *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 150 } : { ...styles.tableHead, minWidth: 190 }}>Order ID</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 120 } : styles.tableHead}>Verification</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 145 } : styles.tableHead}>Shipment Status</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 170 } : styles.tableHead}>{inactiveAgentsOnly ? "Retention Agent" : "Order Created By *"}</TableCell>
              <TableCell sx={inactiveAgentsOnly ? { minWidth: 220 } : styles.tableHead}>Remarks</TableCell>
              {!inactiveAgentsOnly && <TableCell sx={styles.tableHead}>
                Actions *
              </TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
  <TableRow>
    <TableCell colSpan={inactiveAgentsOnly ? 14 : 15} align="center">
      <Box sx={{ py: 3, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <CircularProgress size={24} />
        <Typography variant="body2" sx={{ mt: 1 }}>
          Please wait...
        </Typography>
      </Box>
    </TableCell>
  </TableRow>
) : currentSales.length === 0 ? (
  <TableRow>
    <TableCell colSpan={inactiveAgentsOnly ? 14 : 15} align="center">
      {salesLoadError ? "Sales are unavailable. Retry the search." : hasMore ? "No matching sales on this page. Continue to the next page." : "No sales match these filters."}
    </TableCell>
  </TableRow>
) : (
            currentSales.map((sale) => {
              const fromOrderLink = String(sale.remarks || '').trim().toLowerCase() === 'created through 7-day order link';
              const verificationStatus = fromOrderLink ? 'verified' : sale.verificationStatus;
              const verificationMessage = fromOrderLink || verificationStatus === 'verified' || [
                'Created through the LMS Shopify order flow.',
                'Order ID was not found in the Shopify order index.',
              ].includes(sale.verificationMessage)
                ? '' : sale.verificationMessage;
              return (
              <TableRow key={sale._id} sx={inactiveAgentsOnly ? {
                "&:nth-of-type(even)": { backgroundColor: "#f8fafc" },
                "&:hover": { backgroundColor: "#edf4ff" },
                "& .MuiTableCell-root": { py: 1.1, px: 1.5, fontSize: "0.84rem", color: "#334155", borderBottom: "1px solid #e8edf3" },
                "& .MuiInputBase-input.Mui-disabled": { WebkitTextFillColor: "#334155", opacity: 1 },
                "& .MuiOutlinedInput-root.Mui-disabled fieldset": { borderColor: "transparent" },
              } : undefined}>
                <TableCell>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    type="date"
                    value={editedSales[sale._id]?.date || sale.date || ""}
                    onChange={(e) => handleInputChange(e, sale._id, "date")}
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                  />
                </TableCell>
                <TableCell style={{ whiteSpace: "nowrap", minWidth: "200px" }}>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={editedSales[sale._id]?.name || sale.name || ""}
                    onChange={(e) => handleInputChange(e, sale._id, "name")}
                    fullWidth
                  />
                </TableCell>
                <TableCell style={{ whiteSpace: "nowrap", minWidth: "150px" }}>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={
                      editedSales[sale._id]?.contactNumber ||
                      sale.contactNumber ||
                      ""
                    }
                    onChange={(e) =>
                      handleInputChange(e, sale._id, "contactNumber")
                    }
                    fullWidth
                  />
                </TableCell>
                <TableCell style={{ whiteSpace: "nowrap", minWidth: "170px" }}>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={
                      editedSales[sale._id]?.productsOrdered ||
                      sale.productsOrdered ||
                      ""
                    }
                    onChange={(e) =>
                      handleInputChange(e, sale._id, "productsOrdered")
                    }
                    fullWidth
                  />
                </TableCell>
                <TableCell align="center">
                  <Checkbox
                    checked={includesDiagnosticTest(
                      editedSales[sale._id]?.productsOrdered ?? sale.productsOrdered
                    )}
                    inputProps={{
                      readOnly: true,
                      "aria-label": `Test included for ${sale.name || sale.orderId || "sale"}`,
                    }}
                    disableRipple
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={
                      editedSales[sale._id]?.dosageOrdered ||
                      sale.dosageOrdered ||
                      ""
                    }
                    onChange={(e) =>
                      handleInputChange(e, sale._id, "dosageOrdered")
                    }
                    fullWidth
                  />
                </TableCell>
                <TableCell style={{ whiteSpace: "nowrap", minWidth: "170px" }}>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={(
                      editedSales[sale._id]?.amountPaid ??
                      (sale.upsellAmount > 0
                        ? sale.upsellAmount
                        : sale.amountPaid)
                    ) || 0}
                    onChange={(e) =>
                      handleInputChange(e, sale._id, "amountPaid")
                    }
                    type="number"
                    inputProps={{ min: 0, step: "0.01" }}
                    fullWidth
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={
                      editedSales[sale._id]?.partialPayment ??
                      sale.partialPayment ??
                      ""
                    }
                    onChange={(e) =>
                      handleInputChange(e, sale._id, "partialPayment")
                    }
                    type="number"
                    inputProps={{ min: 0, step: "0.01" }}
                    fullWidth
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={
                      editedSales[sale._id]?.modeOfPayment ||
                      sale.modeOfPayment ||
                      ""
                    }
                    onChange={(e) =>
                      handleInputChange(e, sale._id, "modeOfPayment")
                    }
                    fullWidth
                  />
                </TableCell>
                <TableCell sx={{ minWidth: 190 }}>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    size="small"
                    placeholder="Add Order ID"
                    value={editedSales[sale._id]?.orderId ?? sale.orderId ?? ""}
                    onChange={(e) => handleInputChange(e, sale._id, "orderId")}
                    fullWidth
                  />
                  {sale.orderStatusTags?.length > 0 && (
                    <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mt: 0.75 }} aria-label="Order status">
                      {sale.orderStatusTags.map((status) => (
                        <Chip key={status} size="small" label={status}
                          color={status === "Cancelled" ? "error" : "warning"} variant="outlined" />
                      ))}
                    </Box>
                  )}
                </TableCell>
                <TableCell sx={{ minWidth: 190 }}>
                  <Chip
                    size="small"
                    color={{ verified: "success", needs_review: "warning", order_not_found: "error" }[verificationStatus] || "default"}
                    variant={verificationStatus === "pending" ? "outlined" : "filled"}
                    label={{ verified: "Verified", needs_review: "Needs review", order_not_found: "Order not found", pending: "Not verified" }[verificationStatus] || "Not verified"}
                  />
                  {verificationMessage && <Typography variant="caption" sx={{ display: "block", mt: 0.5, color: "text.secondary" }}>{verificationMessage}</Typography>}
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    variant={sale.shipway_status ? "filled" : "outlined"}
                    color={shipmentColor(sale.shipway_status)}
                    label={sale.shipway_status || "Not available"}
                  />
                </TableCell>
                <TableCell>{sale.orderCreatedBy}</TableCell>
                <TableCell style={{ whiteSpace: "nowrap", minWidth: "180px" }}>
                  <TextField
                    disabled={inactiveAgentsOnly}
                    value={editedSales[sale._id]?.remarks || sale.remarks || ""}
                    onChange={(e) => handleInputChange(e, sale._id, "remarks")}
                    fullWidth
                  />
                </TableCell>
                {!inactiveAgentsOnly && <TableCell>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "nowrap" }}>
                  <Button
                    variant="contained"
                    sx={{ backgroundColor: "black", color: "white" }}
                    onClick={() => handleSave(sale._id)}
                  >
                    {savingStatus[sale._id]
                      ? savingStatus[sale._id]
                      : "Save"}
                  </Button>
                  <IconButton
                    color="error"
                    aria-label={`Delete sale ${sale.orderId || sale.name || "draft"}`}
                    onClick={() => handleDelete(sale._id)}
                  >
                    <Delete />
                  </IconButton>
                  </Box>
                  {saleErrors[sale._id] && <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5, minWidth: 150 }}>{saleErrors[sale._id]}</Typography>}
                </TableCell>}
              </TableRow>
              );
            })
          )}
          </TableBody>
        </Table>
      </TableContainer>
      {inactiveAgentsOnly ? <Box sx={{ mt: 1, px: 1.5, border: "1px solid #dce3ec", borderRadius: 2, backgroundColor: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <Typography variant="body2" sx={{ color: "#475569", fontWeight: 700, py: 1 }}>
          Total leads: {totalLeadsCount === null ? "—" : totalLeadsCount.toLocaleString("en-IN")}
        </Typography>
        <TablePagination
        component="div"
        count={-1}
        page={currentPage}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[10, 30, 50, 100]}
        onRowsPerPageChange={handleRowsPerPageChange}
        onPageChange={(_, page) => page > currentPage ? handleNextPage() : handlePreviousPage()}
        SelectProps={{ disabled: loading }}
        backIconButtonProps={{ disabled: currentPage === 0 || loading }}
        nextIconButtonProps={{ disabled: !hasMore || loading }}
        labelDisplayedRows={() => `Page ${currentPage + 1} · ${displayedSales.filter(sale => !sale._isNew).length} sales`}
        sx={{
          mt: 1,
          borderRadius: 2,
          border: "1px solid #e7e2d5",
          backgroundColor: "#fff",
          boxShadow: "0 8px 18px rgba(17, 24, 39, 0.05)",
          "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
            color: "#4b5563",
            fontSize: "0.82rem",
          },
        }}
        />
      </Box> : <TablePagination
        component="div"
        count={-1}
        page={currentPage}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[10, 30, 50, 100]}
        onRowsPerPageChange={handleRowsPerPageChange}
        onPageChange={(_, page) => page > currentPage ? handleNextPage() : handlePreviousPage()}
        SelectProps={{ disabled: loading }}
        backIconButtonProps={{ disabled: currentPage === 0 || loading }}
        nextIconButtonProps={{ disabled: !hasMore || loading }}
        labelDisplayedRows={() => `Page ${currentPage + 1} · ${displayedSales.filter(sale => !sale._isNew).length} sales`}
        sx={{
          mt: 1,
          borderRadius: 2,
          border: "1px solid #e7e2d5",
          backgroundColor: "#fff",
          boxShadow: "0 8px 18px rgba(17, 24, 39, 0.05)",
          "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { color: "#4b5563", fontSize: "0.82rem" },
        }}
      />}
      <Dialog open={Boolean(deleteConfirm)} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Delete this sale?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will permanently remove the sale{deleteConfirm?.orderId ? ` for Order ID ${deleteConfirm.orderId}` : ""}
            {deleteConfirm?.name ? ` (${deleteConfirm.name})` : ""}. This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={confirmDeleteSale}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};


export default RetentionSales;
