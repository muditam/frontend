import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  CircularProgress,
  Alert,
  Button,
  Chip,
} from "@mui/material";
import axios from "axios";
import { useParams } from "react-router-dom";


const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const FOLLOWUP_FILTERS = {
  "No Followup Set": "notset",
  "Followup Missed": "missed",
  "Followup Today": "today",
  "Followup Tomorrow": "tomorrow",
  "Followup Later": "later",
};

const RetentionDataView = ({ filterType }) => {
  const [leads, setLeads] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const user = useMemo(() => {
    try { return JSON.parse(sessionStorage.getItem("user")); }
    catch { return null; }
  }, []);


  const handlePageChange = (event, newPage) => {
    setCurrentPage(newPage);
  };


  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setCurrentPage(0);
  };


  const salesData = [
    "Sales Done",
    "Sales Done Today",
    "Customers Retained This Month",
  ].includes(filterType);
  const data = salesData ? sales : leads;


  const paginatedData = salesData ? data.slice(
    currentPage * rowsPerPage,
    currentPage * rowsPerPage + rowsPerPage
  ) : data;
  const requestPage = salesData ? 0 : currentPage;
  const requestLimit = salesData ? undefined : rowsPerPage;


  useEffect(() => {
    if (!user?.fullName || !user?.email) {
      setError("Your session is unavailable. Please sign in again.");
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");
    setLeads([]);
    setSales([]);
    const fetchData = async () => {
      try {
        const followupCategory = FOLLOWUP_FILTERS[filterType];
        const response = await axios.get(`${API_BASE}${salesData ? "/api/retention-sales" : "/api/leads/retentions"}`, {
          withCredentials: true,
          timeout: 20000,
          signal: controller.signal,
          params: salesData ? { orderCreatedBy: user.fullName } : {
            fullName: user.fullName, email: user.email,
            page: requestPage + 1, limit: requestLimit,
            retentionStatus: followupCategory || filterType === "Active Customers" ? "Active"
              : filterType === "Lost Customers" ? "Lost" : "All",
            ...(followupCategory ? { followupCategory } : {}),
          },
        });
        if (!active) return;
        if (salesData) {
          if (!Array.isArray(response.data)) throw new Error("Invalid sales response");
          setSales(filterType === "Sales Done"
            ? response.data.filter(sale => sale.orderCreatedBy === user.fullName) : response.data);
        } else {
          const { items, total: count } = response.data || {};
          if (!Array.isArray(items) || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid leads response");
          const lastPage = Math.max(0, Math.ceil(count / requestLimit) - 1);
          setTotal(count);
          if (requestPage > lastPage) { setCurrentPage(lastPage); return; }
          setLeads(items);
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setError(error.response?.data?.message || "Could not load customer details. Please retry.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => { active = false; controller.abort(); };
  }, [user, filterType, salesData, requestPage, requestLimit, retry]);


  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Box sx={{ p: 3 }}>
      <Alert severity="error">{error}</Alert>
      {user?.fullName && user?.email
        ? <Button onClick={() => setRetry(value => value + 1)}>Retry</Button>
        : <Button href="/login">Sign in</Button>}
    </Box>;
  }

  return (
    <Box
      sx={{ padding: { xs: 2, sm: 3, md: 4 }, margin: "auto", width: "95%" }}
    >
      <Typography
        variant="h5"
        gutterBottom
        sx={{ fontWeight: "bold", textAlign: "center", mb: 3 }}
      >
        {filterType} -{" "}
        {[
          "Sales Done",
          "Sales Done Today",
          "Customers Retained This Month",
        ].includes(filterType)
          ? "Sales Data"
          : "Leads Data"}
      </Typography>
      <TableContainer component={Paper} sx={{ maxHeight: 1000 }}>
        {[
          "Sales Done",
          "Sales Done Today",
          "Customers Retained This Month",
        ].includes(filterType) ? (
          <Table stickyHeader aria-label="filtered sales table">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Contact No</TableCell>
                <TableCell>Products Ordered</TableCell>
                <TableCell>Dosage Ordered</TableCell>
                <TableCell>Amount Paid</TableCell>
                <TableCell>Mode of Payment</TableCell>
                <TableCell>Order ID / Status</TableCell>
                <TableCell>Delivery Status</TableCell>
                <TableCell>Order Created By</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedData.length > 0 ? (
                paginatedData.map((sale) => (
                  <TableRow key={sale._id}>
                    <TableCell>{sale.date}</TableCell>
                    <TableCell>{sale.name}</TableCell>
                    <TableCell>{sale.contactNumber}</TableCell>
                    <TableCell>{sale.productsOrdered?.join(", ")}</TableCell>
                    <TableCell>{sale.dosageOrdered}</TableCell>
                    <TableCell>{sale.amountPaid}</TableCell>
                    <TableCell>{sale.modeOfPayment}</TableCell>
                    <TableCell>
                      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
                        <Typography variant="body2">{sale.orderId || "—"}</Typography>
                        {sale.orderStatusTags?.map((status) => (
                          <Chip
                            key={status}
                            size="small"
                            label={status}
                            color={status === "Refunded" || status === "Voided" ? "warning" : "default"}
                            variant="outlined"
                          />
                        ))}
                      </Box>
                    </TableCell>
                    <TableCell>{sale.deliveryStatus}</TableCell>
                    <TableCell>{sale.orderCreatedBy}</TableCell>
                    <TableCell>{sale.actions}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={11} style={{ textAlign: "center" }}>
                    No sales data available
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        ) : (
          <Table stickyHeader aria-label="filtered leads table">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Contact No</TableCell>
                <TableCell>Sales Expert Assigned</TableCell>
                <TableCell>Product Pitched</TableCell>
                <TableCell>Products Ordered</TableCell>
                <TableCell>Dosage Ordered</TableCell>
                <TableCell>Delivery Status</TableCell>
                <TableCell>Health Expert Assigned</TableCell>
                <TableCell>RT Followup Status</TableCell>
                <TableCell>Retention Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedData.length > 0 ? (
                paginatedData.map((lead) => (
                  <TableRow key={lead._id}>
                    <TableCell>{lead.name}</TableCell>
                    <TableCell>{lead.contactNumber}</TableCell>
                    <TableCell>{lead.agentAssigned}</TableCell>
                    <TableCell>{lead.productPitched?.join(", ")}</TableCell>
                    <TableCell>{lead.productsOrdered?.join(", ")}</TableCell>
                    <TableCell>{lead.dosageOrdered}</TableCell>
                    <TableCell>{lead.deliveryStatus}</TableCell>
                    <TableCell>{lead.healthExpertAssigned}</TableCell>
                    <TableCell>{lead.rtFollowupStatus}</TableCell>
                    <TableCell>{lead.retentionStatus}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={10} style={{ textAlign: "center" }}>
                    No leads data available
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
        {/* Pagination */}
        <TablePagination
          rowsPerPageOptions={[10, 25, 50, 100]}
          component="div"
          count={salesData ? data.length : total}
          rowsPerPage={rowsPerPage}
          page={currentPage}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
        />
      </TableContainer>
    </Box>
  );
};

// Reset pagination immediately on navigation to a different dashboard card.
const RetentionData = () => {
  const { filterType } = useParams();
  return <RetentionDataView key={filterType} filterType={filterType} />;
};

export default RetentionData;


