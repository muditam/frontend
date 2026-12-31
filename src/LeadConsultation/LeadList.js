import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Box,
  Button,
  TextField,
  IconButton,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  Avatar,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  InputAdornment,
  Chip,
  Grid,
  Autocomplete,
  FormControlLabel,
  Alert,
} from "@mui/material";
import FormatColorFillIcon from '@mui/icons-material/FormatColorFill';
import { FilterList, Sort } from "@mui/icons-material";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import Menu from "@mui/material/Menu";
import Checkbox from "@mui/material/Checkbox";
import DownloadIcon from "@mui/icons-material/Download";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { CircularProgress } from "@mui/material";
import { Badge } from "@mui/material";
import axios from "axios";
import { isManagerRole } from "../utils/managerRoles";

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const LEAD_COLORS = [
  { label: 'Good', color: '#ffdbbb' },
  { label: 'Very Good', color: '#baddff' },
  { label: 'Excellent', color: '#bafff5' },
  { label: 'No Color', color: '' },
];

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

const getCreatedAtLabel = (createdAt) => {
  if (!createdAt) return "";
  const now = new Date();
  const created = new Date(createdAt);
  now.setHours(0, 0, 0, 0);
  created.setHours(0, 0, 0, 0);
  const diffTime = now.getTime() - created.getTime();
  const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays >= 2 && diffDays <= 7) {
    return created.toLocaleDateString("en-US", { weekday: "long" });
  }
  const day = created.getDate().toString().padStart(2, "0");
  const month = (created.getMonth() + 1).toString().padStart(2, "0");
  const year = created.getFullYear();
  return `${day}/${month}/${year}`;
};

const getFollowUpTag = (followUpDate) => {
  if (!followUpDate) return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(followUpDate);
  date.setHours(0, 0, 0, 0);
  const diffDays = Math.round((date - today) / (1000 * 3600 * 24));
  if (diffDays < 0) return "Missed";
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  return "Later";
};

const getInitials = (name) => {
  if (!name) return "NA";
  const parts = name.split(" ");
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
};

const leadSourceOptions = [
  "Abandoned Cart",
  "BiteSpeed",
  "Business on Bot",
  "Facebook Lead",
  "Google Lead",
  "Incoming Call",
  "Lead Form",
  "Online Store",
  "Others",
  "Rampwin",
  "Reference",
  "Whatsapp",
  "Degpeg",
];

const LeadList = ({
  employees,
  setLocation,
  onSelectCustomer,
  selectedCustomerId,
  reloadTrigger,
}) => {
  const [leadData, setLeadData] = useState({
    name: "",
    phone: "",
    age: "",
    location: "",
    lookingFor: "",
    assignedTo: "",
    followUpDate: new Date().toISOString().split("T")[0],
    leadSource: "",
  });

  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [customers, setCustomers] = useState([]);
  const [colorFilter, setColorFilter] = useState(undefined);
  const [colorMenu, setColorMenu] = useState(null);
  const [colorSaving, setColorSaving] = useState(false);
  const colorSaveLock = useRef(false);
  const [colorError, setColorError] = useState('');
  const [searchQuery, setSearchQuery] = useState("");
  const [locations, setLocations] = useState([]);

  // "", "Open", "Won", "Lost"
  const [filterStatus, setFilterStatus] = useState("");

  const [yesterdayChecked, setYesterdayChecked] = useState(false);
  const [dayBeforeChecked, setDayBeforeChecked] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [rowNumberOffset, setRowNumberOffset] = useState(0);
  const limit = 20;

  const [filterMenuAnchorEl, setFilterMenuAnchorEl] = useState(null);
  const [totalMatchingCustomers, setTotalMatchingCustomers] = useState(0);
  const [selectedFilters, setSelectedFilters] = useState([]);
  const filterOptions = [
    "CONS Scheduled",
    "CONS Done",
    "CNP",
    "On Follow Up",
    "Call Back Later",
  ];

  const handleFilterClose = () => setFilterMenuAnchorEl(null);
  const handleFilterToggle = (opt) => {
    setSelectedFilters((prev) =>
      prev.includes(opt) ? prev.filter((f) => f !== opt) : [...prev, opt]
    );
  };

  const [sortMenuAnchorEl, setSortMenuAnchorEl] = useState(null);
  const [sortOrder, setSortOrder] = useState(null);
  const handleSortClick = (e) => setSortMenuAnchorEl(e.currentTarget);
  const handleSortClose = () => setSortMenuAnchorEl(null);
  const handleSortSelect = (order) => {
    setSortOrder(order);
    setSortMenuAnchorEl(null);
  };

  const [loadingMore, setLoadingMore] = useState(false);
  const listRef = useRef(null);

  const [moreAnchorEl, setMoreAnchorEl] = useState(null);
  const isMoreMenuOpen = Boolean(moreAnchorEl);
  const [loading, setLoading] = useState(false);

  const [filterAgent, setFilterAgent] = useState([]);
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  const [openCount, setOpenCount] = useState(0);
  const [wonCount, setWonCount] = useState(0);
  const [lostCount, setLostCount] = useState(0);

  const [tagCounts, setTagCounts] = useState({});

  const suppressFetchRef = useRef(false);

  const loggedInUser = useMemo(() => {
    return JSON.parse(sessionStorage.getItem("user"));
  }, []);

  const isManager = isManagerRole(loggedInUser?.role);

  const isWonLead = (customer) => customer?.leadStatus === "Sales Done";

  const visibleCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const wonLead = isWonLead(customer);

      // By default or any non-Won status, hide Won leads from list
      if (filterStatus !== "Won" && wonLead) {
        return false;
      }

      // Defensive fallback: if Missed is selected, never show Won in Missed list
      if (selectedFilters.includes("Missed") && wonLead) {
        return false;
      }

      return true;
    });
  }, [customers, filterStatus, selectedFilters]);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    let retryTimer;
    async function fetchLocations() {
      let retry = false;
      try {
        const { data } = await api.get("/api/lead-locations", {
          timeout: 8000,
          signal: controller.signal,
          // Avoid fallback responses cached by the previous endpoint version.
          params: { v: 2 },
        });
        if (controller.signal.aborted) return;
        if (Array.isArray(data?.locations) && data.locations.length) {
          setLocations(data.locations);
        }
        retry = Boolean(data?.fallback || data?.stale || !data?.locations?.length);
      } catch (e) {
        if (controller.signal.aborted) return;
        console.error("Error fetching locations", e);
        retry = true;
      }
      if (retry && !controller.signal.aborted) {
        retryTimer = setTimeout(fetchLocations, 30000);
      }
    }
    fetchLocations();
    return () => {
      controller.abort();
      clearTimeout(retryTimer);
    };
  }, [open]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setLeadData({ ...leadData, [name]: value });
  };

  const calculateCompletionPercent = (customer) => {
    const presalesFields = [
      "leadStatus",
      "hba1c",
      "lastTestDone",
      "fastingSugar",
      "ppSugar",
      "durationOfDiabetes",
      "gender",
      "dietType",
      "weight",
      "sittingTime",
      "exerciseRoutine",
      "outsideMeals",
      "timeOfSleep",
      "assignExpert",
      "doctorCons",
    ];
    const consultationFields = [
      "currentMedications",
      "sideEffects",
      "suddenSugarFluctuations",
      "symptoms",
      "familyHistory",
      "otherConditions",
      "stressLevel",
      "monitorBloodSugar",
      "painInLiver",
      "gutIssues",
      "energyLevels",
      "sleepQuality",
      "sugarCravings",
    ];
    const closingFields = [
      "expectedResult",
      "preferredDiet",
      "courseDuration",
      "freebie",
      "bloodTest",
    ];

    const countFilledFields = (obj, fields) => {
      if (!obj) return 0;
      let filled = 0;
      fields.forEach((field) => {
        const val = obj[field];
        if (Array.isArray(val)) {
          if (val.length > 0) filled++;
        } else if (val !== null && val !== undefined && val !== "") {
          filled++;
        }
      });
      return filled;
    };

    const presales = customer.presales || {};
    const consultation = customer.consultation || {};
    const closing = customer.closing || {};

    const presalesFilled = countFilledFields(presales, presalesFields);
    const consultationFilled = countFilledFields(
      consultation,
      consultationFields
    );
    const closingFilled = countFilledFields(closing, closingFields);

    const totalFields =
      presalesFields.length + consultationFields.length + closingFields.length;
    const filledFields = presalesFilled + consultationFilled + closingFilled;

    return Math.round((filledFields / totalFields) * 100);
  };

  const fetchCounts = async () => {
    try {
      if (!loggedInUser) return;

      const params = {
        role: loggedInUser.role,
      };

      if (loggedInUser.role === "Sales Agent") {
        params.userName = loggedInUser.fullName;
      } else if (loggedInUser.role === "Retention Agent") {
        params.userId = loggedInUser.id || loggedInUser._id;
        params.userName = loggedInUser.fullName;
      }

      const res = await api.get("/api/customers/counts", { params });

      setOpenCount(res.data.openCount || 0);
      setWonCount(res.data.wonCount || 0);
      setLostCount(res.data.lostCount || 0);

      setTagCounts({
        Today: res.data.todayCount || 0,
        Missed: res.data.missedCount || 0,
        Tomorrow: res.data.tomorrowCount || 0,
        "New Lead": res.data.newLeadCount || 0,
      });
    } catch (error) {
      console.error("Error fetching lead counts:", error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (
        !leadData.name ||
        !leadData.phone ||
        !leadData.age ||
        !leadData.leadSource
      ) {
        setError("All fields are required.");
        return;
      }

      const duplicateCheck = await api.get("/api/leads/check-duplicate", {
  params: { contactNumber: leadData.phone },
});

      if (duplicateCheck.data.exists) {
        setError("Phone number already exists.");
        return;
      }

      let ld = new Date();
      if (yesterdayChecked) {
        ld.setDate(ld.getDate() - 1);
      } else if (dayBeforeChecked) {
        ld.setDate(ld.getDate() - 2);
      }

      const payload = {
        ...leadData,
        leadDate: ld.toISOString(),
      };

      await api.post("/api/customers", payload);

      setError("");
      setOpen(false);
      fetchCustomers(1, true, searchQuery);
    } catch (err) {
      setError("Error saving customer data.");
    }
  };

  const fetchCustomers = async (
    page = 1,
    reset = false,
    searchValue = "",
    skip = null
  ) => {
    setLoading(true);
    try {
      const trimmedSearch = String(searchValue || "").trim();
      const isLeadNumberSearch = /^\d{1,3}$/.test(trimmedSearch);
      const isPhonePrefixSearch = /^\d{4,}$/.test(trimmedSearch);
      const phoneDigits = trimmedSearch.replace(/\D/g, "");
      const phonePrefix = phoneDigits.length > 10 ? phoneDigits.slice(-10) : phoneDigits;
      if (isLeadNumberSearch && Number(trimmedSearch) < 1) {
        setCustomers([]);
        setTotalMatchingCustomers(0);
        setTotalPages(1);
        setCurrentPage(1);
        setRowNumberOffset(0);
        setLoading(false);
        return;
      }
      const filters = isLeadNumberSearch || !trimmedSearch
        ? {}
        : isPhonePrefixSearch
          ? { phonePrefix }
          : { search: trimmedSearch };
      if (colorFilter !== undefined) filters.rowColor = colorFilter;

      const params = {
        page,
        limit: isLeadNumberSearch ? 1 : limit,
        filters: JSON.stringify(filters),
        status: filterStatus,
        tags: JSON.stringify(selectedFilters),
        sortBy: sortOrder,
        userRole: loggedInUser?.role,
        userId: loggedInUser?.id || loggedInUser?._id,
        userName: loggedInUser?.fullName,
      };

      if (isLeadNumberSearch) params.skip = Number(trimmedSearch) - 1;
      else if (skip !== null) params.skip = skip;

      if (filterAgent.length > 0) {
        params.assignedTo = filterAgent.join(",");
      }

      if (filterDateFrom) params.createdAtFrom = filterDateFrom;
      if (filterDateTo) params.createdAtTo = filterDateTo;

      const response = await api.get("/api/customers", { params });

      if (reset) {
        setRowNumberOffset(isLeadNumberSearch ? Number(trimmedSearch) - 1 : 0);
        setCustomers(response.data.customers);
        setTotalMatchingCustomers(response.data.totalCustomers);
      } else {
        setCustomers((prev) => [...prev, ...response.data.customers]);
      }

      setTotalPages(response.data.totalPages);
      setCurrentPage(response.data.currentPage);
    } catch (err) {
      console.error("Error fetching customers:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCounts();
  }, [filterStatus, filterAgent]);

  useEffect(() => {
    if (suppressFetchRef.current) {
      suppressFetchRef.current = false;
      return;
    }

    fetchCustomers(1, true, searchQuery);
  }, [
    reloadTrigger,
    loggedInUser,
    searchQuery,
    filterStatus,
    selectedFilters,
    sortOrder,
    filterDateFrom,
    filterDateTo,
    colorFilter,
    filterAgent,
  ]);

  const saveLeadColor = async (rowColor) => {
    if (!colorMenu || colorSaveLock.current) return;
    const id = colorMenu.id;
    colorSaveLock.current = true;
    setColorSaving(true);
    setColorError('');
    try {
      const { data } = await api.patch(`/api/customers/${id}/color`, { rowColor }, { timeout: 10000 });
      setCustomers(current => current.map(customer => customer._id === id ? { ...customer, rowColor: data.rowColor } : customer));
      setColorMenu(null);
      if (colorFilter !== undefined) fetchCustomers(1, true, searchQuery);
    } catch (error) {
      setColorError(error?.response?.data?.message || 'Could not save lead color. Please retry.');
    } finally {
      colorSaveLock.current = false;
      setColorSaving(false);
    }
  };

  const handleScroll = () => {
    const container = listRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    if (
      scrollTop + clientHeight >= scrollHeight - 50 &&
      !loadingMore &&
      currentPage < totalPages &&
      !/^\d{1,3}$/.test(String(searchQuery).trim())
    ) {
      setLoadingMore(true);
      fetchCustomers(currentPage + 1, false, searchQuery).finally(() => setLoadingMore(false));
    }
  };

  const handleDownloadCSV = () => {
    try {
      const params = new URLSearchParams();

      if (searchQuery)
        params.append("filters", JSON.stringify({ search: searchQuery }));
      if (colorFilter !== undefined) {
        const exportFilters = JSON.parse(params.get('filters') || '{}');
        exportFilters.rowColor = colorFilter;
        params.set('filters', JSON.stringify(exportFilters));
      }
      if (filterStatus) params.append("status", filterStatus);
      if (selectedFilters.length > 0)
        params.append("tags", JSON.stringify(selectedFilters));
      if (filterAgent.length > 0)
        params.append("assignedTo", filterAgent.join(","));
      if (filterDateFrom) params.append("createdAtFrom", filterDateFrom);
      if (filterDateTo) params.append("createdAtTo", filterDateTo);

      const url = `http://localhost:5001/api/customers/export-csv?${params.toString()}`;

      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "customers.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Error triggering CSV download:", error);
      alert("Failed to download CSV.");
    }
  };

  const handleMoreClick = (event) => {
    setMoreAnchorEl(event.currentTarget);
  };

  const handleMoreClose = () => {
    setMoreAnchorEl(null);
  };

  const activeFilters =
    !!filterStatus ||
    selectedFilters.length > 0 ||
    !!searchQuery ||
    filterAgent.length > 0 ||
    !!filterDateFrom ||
    !!filterDateTo || colorFilter !== undefined;

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Box
        sx={{
          backgroundColor: "black",
          color: "white",
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          p: 0.5,
        }}
      >
        <Button
          startIcon={<PersonAddIcon />}
          variant="contained"
          size="small"
          sx={{
            minWidth: 40,
            padding: "4px",
            textTransform: "none",
            fontSize: "0.6rem",
            backgroundColor: "black",
          }}
          onClick={() => setOpen(true)}
        />

        <Button
          startIcon={<FolderOpenIcon />}
          variant={filterStatus === "Open" ? "contained" : "outlined"}
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "4px 8px",
          }}
          onClick={() => setFilterStatus(filterStatus === "Open" ? "" : "Open")}
        >
          Open ({openCount})
        </Button>

        <Button
          startIcon={<CheckCircleIcon />}
          variant={filterStatus === "Won" ? "contained" : "outlined"}
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "4px 8px",
          }}
          onClick={() => setFilterStatus(filterStatus === "Won" ? "" : "Won")}
        >
          Won ({wonCount})
        </Button>

        <Button
          startIcon={<CancelIcon />}
          variant={filterStatus === "Lost" ? "contained" : "outlined"}
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "4px 8px",
          }}
          onClick={() => setFilterStatus(filterStatus === "Lost" ? "" : "Lost")}
        >
          Lost ({lostCount})
        </Button>
      </Box>

      <Box
        sx={{
          backgroundColor: "#222",
          color: "white",
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          p: 0.5,
          flexWrap: "wrap",
        }}
      >
        <Button
          variant={selectedFilters.includes("Today") ? "contained" : "outlined"}
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "2px",
          }}
          onClick={() => handleFilterToggle("Today")}
        >
          Today ({tagCounts["Today"] || 0})
        </Button>

        <Button
          variant={selectedFilters.includes("Missed") ? "contained" : "outlined"}
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "2px",
          }}
          onClick={() => handleFilterToggle("Missed")}
        >
          Missed ({tagCounts["Missed"] || 0})
        </Button>

        <Button
          variant={
            selectedFilters.includes("Tomorrow") ? "contained" : "outlined"
          }
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "2px",
          }}
          onClick={() => handleFilterToggle("Tomorrow")}
        >
          Tomorrow ({tagCounts["Tomorrow"] || 0})
        </Button>

        <Button
          variant={
            selectedFilters.includes("New Lead") ? "contained" : "outlined"
          }
          size="small"
          sx={{
            textTransform: "none",
            fontSize: "0.6rem",
            borderColor: "white",
            color: "white",
            padding: "2px",
          }}
          onClick={() => handleFilterToggle("New Lead")}
        >
          New Lead ({tagCounts["New Lead"] || 0})
        </Button>
      </Box>

      <Box sx={{ p: 1, display: "flex", alignItems: "center", gap: 0.25, minWidth: 0 }}>
        <TextField
          fullWidth
          variant="outlined"
          placeholder="Search leads..."
          size="small"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ fontSize: "0.8rem", flex: 1, minWidth: 0 }}
        />

        <Box sx={{ display: "flex", alignItems: "center", gap: 0.25, flex: "0 0 auto" }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Badge
              badgeContent={activeFilters ? totalMatchingCustomers : 0}
              max={9999}
              color="primary"
              invisible={!activeFilters}
              overlap="circular"
              anchorOrigin={{ vertical: "top", horizontal: "right" }}
              sx={{
                width: 32,
                display: "flex",
                justifyContent: "center",
                "& .MuiBadge-badge": {
                  fontSize: "0.6rem",
                  height: 16,
                  minWidth: 16,
                  padding: "0 4px",
                },
              }}
            >
              <IconButton
                size="small"
                sx={{ color: "black", width: 32, height: 32, p: 0.25 }}
                onClick={(e) => setFilterMenuAnchorEl(e.currentTarget)}
              >
                <FilterList fontSize="small" />
              </IconButton>
            </Badge>
          </Box>

          <Menu
            anchorEl={filterMenuAnchorEl}
            open={Boolean(filterMenuAnchorEl)}
            onClose={handleFilterClose}
          >
            {filterOptions.map((opt) => (
              <MenuItem key={opt} onClick={() => handleFilterToggle(opt)}>
                <Checkbox checked={selectedFilters.includes(opt)} />
                {opt}
              </MenuItem>
            ))}
          </Menu>

          <IconButton size="small" sx={{ color: "black", width: 32, height: 32, p: 0.25 }} onClick={handleSortClick}>
            <Sort fontSize="small" />
          </IconButton>

          <Menu
            anchorEl={sortMenuAnchorEl}
            open={Boolean(sortMenuAnchorEl)}
            onClose={handleSortClose}
          >
            <MenuItem onClick={() => handleSortSelect("asc")}>
              Sort A to Z
            </MenuItem>
            <MenuItem onClick={() => handleSortSelect("desc")}>
              Sort Z to A
            </MenuItem>
            <MenuItem onClick={() => handleSortSelect("newest")}>
              Newest First
            </MenuItem>
            <MenuItem onClick={() => handleSortSelect("oldest")}>
              Oldest First
            </MenuItem>
            <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: '0.75rem', color: 'text.secondary', fontWeight: 700 }}>Sort By Color</Typography>
            <MenuItem selected={colorFilter === undefined} onClick={() => { setColorFilter(undefined); handleSortClose(); }}>All Colors</MenuItem>
            {LEAD_COLORS.map(({ label, color }) => <MenuItem key={label} selected={colorFilter === color}
              onClick={() => { setColorFilter(color); handleSortClose(); }}>
              <Box sx={{ width: 16, height: 16, mr: 1, borderRadius: 0.5, bgcolor: color || '#f0f0f0', border: '1px solid #ccc' }} />
              {label}
            </MenuItem>)}
          </Menu>

          <IconButton
            size="small"
            sx={{ color: "black", width: 32, height: 32, p: 0.25 }}
            onClick={handleMoreClick}
            title="More Options"
          >
            <MoreVertIcon fontSize="small" />
          </IconButton>

          <Menu
            anchorEl={moreAnchorEl}
            open={isMoreMenuOpen}
            onClose={handleMoreClose}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            PaperProps={{
              sx: {
                width: { xs: "min(360px, calc(100vw - 24px))", sm: 360 },
                maxWidth: "calc(100vw - 24px)",
                maxHeight: "min(75vh, 520px)",
                overflowY: "auto",
                bgcolor: "#fff",
                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.18)",
                color: "#17243d",
                p: 1,
                border: "1px solid #e2e8f0",
                borderRadius: 2,
                "& .MuiMenuItem-root": {
                  fontSize: "0.9rem",
                  borderRadius: 1.5,
                },
                "& .MuiInputLabel-root": {
                  color: "#64748b",
                },
                "& .MuiOutlinedInput-root": {
                  color: "#17243d",
                  borderRadius: 1.5,
                  "& fieldset": {
                    borderColor: "#cbd5e1",
                  },
                  "&:hover fieldset": {
                    borderColor: "#94a3b8",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: "#1976d2",
                  },
                },
                "& .MuiSvgIcon-root": {
                  color: "#475569",
                },
                "& .MuiCheckbox-root": {
                  color: "#64748b",
                },
              },
            }}
          >
            {isManager && (
              <Box sx={{ px: 0.5, pt: 0.25, display: "flex", alignItems: "center", gap: 1 }}>
                <MenuItem
                  onClick={() => {
                    handleMoreClose();
                    handleDownloadCSV();
                  }}
                  sx={{ minHeight: 40, px: 1, flex: "1 1 0", minWidth: 0, justifyContent: "space-between", fontWeight: 650 }}
                >
                  Download CSV
                  <DownloadIcon fontSize="small" sx={{ ml: 1, flexShrink: 0 }} />
                </MenuItem>
                <FormControl size="small" sx={{ flex: "1 1 0", minWidth: 0 }}>
                  <InputLabel>Expert filter</InputLabel>
                  <Select
                    label="Expert filter"
                    multiple
                    value={filterAgent}
                    onChange={(e) => {
                      const value = e.target.value;
                      setFilterAgent(
                        typeof value === "string" ? value.split(",") : value
                      );
                    }}
                    renderValue={(selected) => selected.join(", ")}
                  >
                    {employees.map((emp) => (
                      <MenuItem key={emp._id} value={emp.fullName}>
                        <Checkbox checked={filterAgent.includes(emp.fullName)} />
                        {emp.fullName}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )}

            <Box sx={{ px: 0.5, py: 0.75 }}>
              <Typography variant="caption" sx={{ display: "block", mb: 0.75, color: "#64748b", fontWeight: 700, letterSpacing: 0.2 }}>
                Filter by created date
              </Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
                <TextField
                  label="From date"
                  type="date"
                  size="small"
                  fullWidth
                  value={filterDateFrom}
                  inputProps={{ max: filterDateTo || undefined }}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setFilterDateFrom(nextFrom);
                    if (filterDateTo && nextFrom > filterDateTo) setFilterDateTo(nextFrom);
                  }}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  label="To date"
                  type="date"
                  size="small"
                  fullWidth
                  value={filterDateTo}
                  inputProps={{ min: filterDateFrom || undefined }}
                  onChange={(e) => {
                    const nextTo = e.target.value;
                    if (!filterDateFrom || nextTo >= filterDateFrom) setFilterDateTo(nextTo);
                  }}
                  InputLabelProps={{ shrink: true }}
                />
              </Box>
            </Box>
          </Menu>
        </Box>
      </Box>

      {colorError && <Alert severity="error" onClose={() => setColorError('')}>{colorError}</Alert>}
      <Menu anchorEl={colorMenu?.anchor || null} open={Boolean(colorMenu)} onClose={() => { if (!colorSaving) setColorMenu(null); }}>
        {LEAD_COLORS.map(({ label, color }) => <MenuItem key={label} disabled={colorSaving}
          onClick={() => saveLeadColor(color)}>
          <Box sx={{ width: 16, height: 16, mr: 1, borderRadius: 0.5, bgcolor: color || '#f0f0f0', border: '1px solid #ccc' }} />
          {color ? label : 'Remove Color'}
        </MenuItem>)}
      </Menu>
      <Box ref={listRef} onScroll={handleScroll} sx={{ flex: 1, overflowY: "auto" }}>
        {loading && customers.length === 0 ? (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              mt: 4,
            }}
          >
            <CircularProgress />
            <Typography variant="body2" sx={{ mt: 1 }}>
              Please wait...
            </Typography>
          </Box>
        ) : (
          visibleCustomers.map((customer, index) => (
            <Box
              key={customer._id}
              onClick={() => {
                suppressFetchRef.current = true;
                onSelectCustomer(customer._id);
              }}
              sx={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                px: 1,
                py: 0.5,
                borderBottom: "1px solid #e0e0e0",
                cursor: "pointer",
                background: customer.rowColor ? `linear-gradient(135deg, ${customer.rowColor} 0%, #fff 100%)` : undefined,
                boxShadow: customer._id === selectedCustomerId ? 'inset 3px 0 #1976d2' : undefined,
                backgroundColor:
                  customer._id === selectedCustomerId ? "#e0f7fa" : "inherit",
                ":hover": {
                  backgroundColor:
                    customer._id === selectedCustomerId ? "#e0f7fa" : "#f9f9f9",
                },
              }}
            >
              <Typography
                sx={{
                  position: "absolute",
                  top: 4,
                  left: 4,
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "#888",
                  px: 0.6,
                  py: 0.2,
                  borderRadius: "4px",
                }}
              >
                {rowNumberOffset + index + 1}
              </Typography>

              <Box sx={{ position: 'relative', mr: 1 }}>
              <Avatar
                sx={{
                  bgcolor: "black",
                  color: "white",
                  width: 30,
                  height: 30,
                  fontSize: "0.8rem",
                }}
              >
                {getInitials(customer.name)}
              </Avatar>
              <IconButton size="small" aria-label={`Set lead color for ${customer.name}`} disabled={colorSaving}
                onClick={(event) => { event.stopPropagation(); setColorMenu({ anchor: event.currentTarget, id: customer._id }); }}
                sx={{ position: 'absolute', bottom: -8, left: -5, width: 20, height: 20, p: 0.25, bgcolor: '#fff', border: '1px solid #cbd5e1' }}>
                <FormatColorFillIcon sx={{ fontSize: 13 }} />
              </IconButton>
              </Box>

              <Box sx={{ flex: 1 }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: "bold", fontSize: "0.8rem" }}
                  >
                    {`${customer.name} - ${customer.age}`}
                  </Typography>

                  <Typography
                    variant="body2"
                    sx={{ fontSize: "0.7rem", color: "gray" }}
                  >
                    {getCreatedAtLabel(customer.createdAt)}
                  </Typography>
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mt: 0.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontSize: "0.7rem", color: "gray" }}
                  >
                    {customer.lookingFor ? customer.lookingFor : "No Condition"} •{" "}
                    {customer.assignedTo ? customer.assignedTo : "Unassigned"}
                  </Typography>

                  {![
                    "Switch Off",
                    "General Query",
                    "Fake Lead",
                    "Invalid Number",
                    "Not Interested",
                    "Sales Done",
                  ].includes(customer.leadStatus) && (
                    <Chip
                      label={getFollowUpTag(customer.followUpDate)}
                      size="small"
                      sx={{
                        fontSize: "0.7rem",
                        backgroundColor:
                          getFollowUpTag(customer.followUpDate) === "Missed"
                            ? "#e57373"
                            : getFollowUpTag(customer.followUpDate) === "Today"
                            ? "#81c784"
                            : getFollowUpTag(customer.followUpDate) === "Tomorrow"
                            ? "#64b5f6"
                            : "#ffb74d",
                        color: "white",
                      }}
                    />
                  )}
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    mt: 0.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ color: "gray", fontSize: "0.7rem" }}
                  >
                    {customer.location || "Unknown"}
                  </Typography>

                  {customer.leadStatus === "CONS Scheduled" && (
                    <Chip
                      label="Scheduled"
                      size="small"
                      sx={{
                        ml: 1,
                        fontSize: "0.7rem",
                        backgroundColor: "#64b5f6",
                        color: "white",
                      }}
                    />
                  )}

                  {customer.leadStatus === "CONS Done" && (
                    <Chip
                      label="Done"
                      size="small"
                      sx={{
                        ml: 1,
                        fontSize: "0.7rem",
                        backgroundColor: "#81c784",
                        color: "white",
                      }}
                    />
                  )}

                  {customer.leadStatus === "Sales Done" && (
                    <Chip
                      label="WON"
                      size="small"
                      sx={{
                        ml: 1,
                        fontSize: "0.7rem",
                        backgroundColor: "#d3ac2f",
                        color: "white",
                      }}
                    />
                  )}
                </Box>
              </Box>

              <Box
                sx={{
                  position: "absolute",
                  bottom: 4,
                  right: 8,
                  bgcolor: "#1976d2",
                  color: "white",
                  px: 0.7,
                  py: 0.3,
                  borderRadius: "4px",
                  fontSize: "0.65rem",
                  fontWeight: "bold",
                  userSelect: "none",
                }}
              >
                {calculateCompletionPercent(customer)}%
              </Box>
            </Box>
          ))
        )}

        {loadingMore && (
          <Box sx={{ textAlign: "center", py: 1 }}>
            <CircularProgress size={24} />
          </Box>
        )}
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogContent>
          <Typography
            variant="h6"
            sx={{ mb: 2, fontWeight: "bold", fontSize: "0.9rem" }}
          >
            Add New Lead
          </Typography>

          <Grid container spacing={1}>
            <Grid item xs={4}>
              <TextField
                label="Name"
                name="name"
                value={leadData.name}
                onChange={handleChange}
                fullWidth
                required
                size="small"
              />
            </Grid>

            <Grid item xs={4}>
              <TextField
                label="Phone"
                name="phone"
                value={leadData.phone}
                onChange={handleChange}
                fullWidth
                required
                type="tel"
                size="small"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">+91</InputAdornment>
                  ),
                }}
              />
            </Grid>

            <Grid item xs={4}>
              <TextField
                label="Age"
                name="age"
                value={leadData.age}
                onChange={handleChange}
                fullWidth
                required
                type="number"
                size="small"
              />
            </Grid>

            <Grid item xs={6}>
              <FormControl fullWidth required size="small">
                <InputLabel>Looking For</InputLabel>
                <Select
                  name="lookingFor"
                  value={leadData.lookingFor}
                  onChange={handleChange}
                  label="Looking For"
                >
                  <MenuItem value="Diabetes">Diabetes</MenuItem>
                  <MenuItem value="Fatty Liver">Fatty Liver</MenuItem>
                  <MenuItem value="Cholesterol">Cholesterol</MenuItem>
                  <MenuItem value="Others">Others</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={6}>
              <Autocomplete
                options={locations}
                value={leadData.location}
                onChange={(event, newValue) =>
                  setLeadData({ ...leadData, location: newValue })
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Location"
                    variant="outlined"
                    size="small"
                  />
                )}
              />
            </Grid>

            <Grid item xs={6}>
              <FormControl fullWidth required size="small">
                <InputLabel>Assigned To</InputLabel>
                <Select
                  name="assignedTo"
                  value={leadData.assignedTo}
                  onChange={handleChange}
                  label="Assigned To"
                >
                  <MenuItem value="">Unassigned</MenuItem>
                  {employees.map((employee) => {
                    const displayName =
                      employee.fullName ||
                      employee.agentName ||
                      (employee.firstName && employee.lastName
                        ? `${employee.firstName} ${employee.lastName}`
                        : employee.name) ||
                      "No Name Provided";

                    return (
                      <MenuItem key={employee._id} value={displayName}>
                        {displayName}
                      </MenuItem>
                    );
                  })}
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={6}>
              <FormControl fullWidth required size="small">
                <InputLabel>Lead Source</InputLabel>
                <Select
                  name="leadSource"
                  value={leadData.leadSource}
                  onChange={handleChange}
                  label="Lead Source"
                >
                  {leadSourceOptions.map((source) => (
                    <MenuItem key={source} value={source}>
                      {source}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid
              item
              xs={12}
              sx={{ display: "flex", gap: 2, alignItems: "center" }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    checked={yesterdayChecked}
                    onChange={(e) => {
                      setYesterdayChecked(e.target.checked);
                      if (e.target.checked) setDayBeforeChecked(false);
                    }}
                  />
                }
                label="Yesterday"
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={dayBeforeChecked}
                    onChange={(e) => {
                      setDayBeforeChecked(e.target.checked);
                      if (e.target.checked) setYesterdayChecked(false);
                    }}
                  />
                }
                label="Day Before Yesterday"
              />
            </Grid>
          </Grid>

          {error && (
            <Typography color="error" sx={{ mt: 1, fontSize: "0.7rem" }}>
              {error}
            </Typography>
          )}

          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 2 }}>
            <Button onClick={() => setLeadData({})} variant="outlined" size="small">
              Reset
            </Button>

            <Button
              type="submit"
              onClick={handleSubmit}
              variant="contained"
              sx={{ background: "black", color: "#fff", fontSize: "0.8rem" }}
              size="small"
            >
              Save
            </Button>
          </Box>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpen(false)} color="secondary" size="small">
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default LeadList;
