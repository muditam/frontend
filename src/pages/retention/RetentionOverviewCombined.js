import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { clearCachedData, getCachedData } from "../../utils/apiCache";
import RetentionNoCohortSummary from "../../components/RetentionNoCohortSummary";

const RETENTION_OVERVIEW_CACHE_TTL_MS = 30 * 1000;
const UNKNOWN_BUCKETS = [["unknown", "Unknown"], ["noCohortProducts", "No cohort products"]];
const withUnknownTotal = (counts = {}) => ({
  ...counts,
  unknown: Number(counts.unknown ?? (Number(counts.durationUnknown || 0) + Number(counts.orderDataUnavailable || 0))),
});

export default function RetentionOverviewCombined() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [lookbackDays] = useState(540);
  const [expertSummary, setExpertSummary] = useState({ combined: {}, experts: [] });
  const [sortBy, setSortBy] = useState("totalActiveCustomers");
  const [sortDir, setSortDir] = useState("desc");
  const currentUserId = (() => {
    try {
      const user = JSON.parse(sessionStorage.getItem("user") || "{}");
      return String(user?.id || user?._id || user?.email || "anonymous");
    } catch {
      return "anonymous";
    }
  })();

  const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
  
  const buildUrl = (path) => `${API_BASE}${path}`;

  const fetchJson = async (path) => {
    const res = await fetch(buildUrl(path), {
      headers: { Accept: "application/json" },
      credentials: "include",
    });
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const raw = await res.text();

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${raw.slice(0, 180)}`);
    }
    if (!contentType.includes("application/json")) {
      throw new Error(`Expected JSON but got ${contentType || "unknown"}: ${raw.slice(0, 180)}`);
    }

    try {
      return JSON.parse(raw);
    } catch {
      throw new Error(`Invalid JSON response: ${raw.slice(0, 180)}`);
    }
  };

  const fetchExpertSummary = async ({ refresh = false } = {}) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ lookbackDays: String(lookbackDays) });
      const cacheKey = `retention-overview-combined:summary:v4:${currentUserId}:${params.toString()}`;
      if (refresh) clearCachedData(cacheKey);
      const json = await getCachedData(
        cacheKey,
        () => fetchJson(`/cohart-dataApi/active-customers-expert-summary?${params.toString()}`),
        RETENTION_OVERVIEW_CACHE_TTL_MS
      );
      setExpertSummary({
        ownershipConflicts: Number(json?.ownershipConflicts || 0),
        combined: withUnknownTotal(json?.combined || {}),
        experts: Array.isArray(json?.experts) ? json.experts.map(withUnknownTotal) : [],
      });
      setHasLoaded(true);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setLoading(false);
    }
  };

  const pct = (count, total) => {
    const c = Number(count || 0);
    const t = Number(total || 0);
    if (!t) return "0.0%";
    return `${((c / t) * 100).toFixed(1)}%`;
  };

  const openCategoryInNewTab = (category) => {
    try {
      const rawUser = sessionStorage.getItem("user");
      if (rawUser) {
        const userObj = JSON.parse(rawUser);
        localStorage.setItem(
          "session:user:bridge",
          JSON.stringify({ user: userObj, ts: Date.now() })
        );
      }
    } catch {
      // no-op
    }
    const href = `/retention/overview-combined/details/${category}`;
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const pctNum = (count, total) => {
    const c = Number(count || 0);
    const t = Number(total || 0);
    if (!t) return 0;
    return (c / t) * 100;
  };

  const handleSort = (key) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(key);
    setSortDir("desc");
  };

  const sortedExperts = [...(expertSummary?.experts || [])].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    if (sortBy === "totalActiveCustomers") {
      const av = Number(a?.totalActiveCustomers || 0);
      const bv = Number(b?.totalActiveCustomers || 0);
      if (av !== bv) return (av - bv) * dir;
      return String(a?.healthExpert || "").localeCompare(String(b?.healthExpert || ""));
    }

    if (["finished", "next10Days", "next10to20Days", "supply20PlusDays", "unknown", "noCohortProducts"].includes(sortBy)) {
      const ap = pctNum(a?.[sortBy], a?.totalActiveCustomers);
      const bp = pctNum(b?.[sortBy], b?.totalActiveCustomers);
      if (ap !== bp) return (ap - bp) * dir;
      return String(a?.healthExpert || "").localeCompare(String(b?.healthExpert || ""));
    }
    return 0;
  });

  useEffect(() => {
    fetchExpertSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookbackDays]);

  return (
    <Box sx={{ p: 2 }}>
      <Card sx={{ borderRadius: 3, border: "1px solid #D4DFEC", boxShadow: "0 16px 34px rgba(15,23,42,0.1)", background: "linear-gradient(165deg, #FFFFFF 0%, #F6FAFF 100%)" }}>
        <CardContent>
          <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", md: "center" }} spacing={1.5}>
            <Typography variant="h5" sx={{ fontWeight: 800, color: "#0F172A" }}>
              Retention Overview Combined
            </Typography>
            <Button onClick={() => fetchExpertSummary({ refresh: true })} variant="outlined" size="small">Refresh</Button>
          </Stack>

          <Divider sx={{ my: 2 }} />

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {hasLoaded
                ? `Latest data could not be refreshed. Showing the last successful values. ${error}`
                : `Retention overview is unavailable. ${error}`}
            </Alert>
          )}

          {loading && !hasLoaded ? (
            <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 4 }}>
              <CircularProgress size={20} />
              <Typography variant="body2">Loading combined retention overview…</Typography>
            </Stack>
          ) : !hasLoaded ? null : (
            <>
              {expertSummary.ownershipConflicts > 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  {expertSummary.ownershipConflicts} customers have conflicting expert assignments with no clear latest owner.
                  They are excluded from expert totals until ownership is confirmed. Review Duplicate Numbers,
                  then use Lead Migration to assign the customer’s duplicate leads to the correct Health Expert.
                </Alert>
              )}
              <Card sx={{ borderRadius: 2, border: "1px solid #E2E8F0", mb: 2 }}>
                <CardContent sx={{ p: 1.5 }}>
                  <Typography sx={{ fontWeight: 800, color: "#0F172A", mb: 1 }}>
                    Combined Active Customers
                  </Typography>
                  <Grid container spacing={1}>
                    <Grid item xs={12} sm={6} md={2.4}>
                      <Chip
                        label={`Total Active: ${expertSummary?.combined?.totalActiveCustomers || 0} (100.0%)`}
                        sx={{ bgcolor: "#EEF2FF", border: "1px solid #C7D2FE", fontWeight: 700, width: "100%" }}
                        onClick={() => openCategoryInNewTab("totalActive")}
                        clickable
                        icon={<OpenInNewIcon sx={{ fontSize: 16 }} />}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6} md={2.4}>
                      <Chip
                        label={`Finished: ${expertSummary?.combined?.finished || 0} (${pct(expertSummary?.combined?.finished, expertSummary?.combined?.totalActiveCustomers)})`}
                        sx={{ bgcolor: "#FEE2E2", border: "1px solid #FCA5A5", fontWeight: 700, width: "100%" }}
                        onClick={() => openCategoryInNewTab("finished")}
                        clickable
                        icon={<OpenInNewIcon sx={{ fontSize: 16 }} />}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6} md={2.4}>
                      <Chip
                        label={`Finishing in 10 Days: ${expertSummary?.combined?.next10Days || 0} (${pct(expertSummary?.combined?.next10Days, expertSummary?.combined?.totalActiveCustomers)})`}
                        sx={{ bgcolor: "#FFEDD5", border: "1px solid #FDBA74", fontWeight: 700, width: "100%" }}
                        onClick={() => openCategoryInNewTab("next10Days")}
                        clickable
                        icon={<OpenInNewIcon sx={{ fontSize: 16 }} />}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6} md={2.4}>
                      <Chip
                        label={`10–20 Days: ${expertSummary?.combined?.next10to20Days || 0} (${pct(expertSummary?.combined?.next10to20Days, expertSummary?.combined?.totalActiveCustomers)})`}
                        sx={{ bgcolor: "#FEF9C3", border: "1px solid #FDE047", fontWeight: 700, width: "100%" }}
                        onClick={() => openCategoryInNewTab("next10to20Days")}
                        clickable
                        icon={<OpenInNewIcon sx={{ fontSize: 16 }} />}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6} md={2.4}>
                      <Chip
                        label={`20+ Days: ${expertSummary?.combined?.supply20PlusDays || 0} (${pct(expertSummary?.combined?.supply20PlusDays, expertSummary?.combined?.totalActiveCustomers)})`}
                        sx={{ bgcolor: "#DCFCE7", border: "1px solid #86EFAC", fontWeight: 700, width: "100%" }}
                        onClick={() => openCategoryInNewTab("supply20PlusDays")}
                        clickable
                        icon={<OpenInNewIcon sx={{ fontSize: 16 }} />}
                      />
                    </Grid>
                    {UNKNOWN_BUCKETS.filter(([key]) => key !== "noCohortProducts").map(([key, label]) => (
                      <Grid item xs={12} sm={6} key={key}>
                        <Chip label={`${label}: ${expertSummary?.combined?.[key] || 0} (${pct(expertSummary?.combined?.[key], expertSummary?.combined?.totalActiveCustomers)})`}
                          sx={{ bgcolor: "#F1F5F9", fontWeight: 700, width: "100%" }}
                          onClick={() => openCategoryInNewTab(key)} clickable icon={<OpenInNewIcon sx={{ fontSize: 16 }} />} />
                      </Grid>
                    ))}
                  </Grid>
                  <RetentionNoCohortSummary count={expertSummary?.combined?.noCohortProducts}
                    onOpen={() => openCategoryInNewTab("noCohortProducts")} />
                </CardContent>
              </Card>

              <Card sx={{ borderRadius: 2, border: "1px solid #E2E8F0", mb: 2 }}>
                <CardContent sx={{ p: 1.5 }}>
                  <Typography sx={{ fontWeight: 800, color: "#0F172A", mb: 1 }}>
                    Retention Experts Summary (Active Customers Only)
                  </Typography>
                  <TableContainer sx={{ border: "1px solid #E2E8F0", borderRadius: 2, maxHeight: 420 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Health Expert</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="center">
                            <TableSortLabel
                              active={sortBy === "totalActiveCustomers"}
                              direction={sortBy === "totalActiveCustomers" ? sortDir : "desc"}
                              onClick={() => handleSort("totalActiveCustomers")}
                              sx={{ "& .MuiTableSortLabel-icon": { opacity: 1 } }}
                            >
                              Total Active Customers
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="center">
                            <TableSortLabel
                              active={sortBy === "finished"}
                              direction={sortBy === "finished" ? sortDir : "desc"}
                              onClick={() => handleSort("finished")}
                              sx={{ "& .MuiTableSortLabel-icon": { opacity: 1 } }}
                            >
                              Finished
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="center">
                            <TableSortLabel
                              active={sortBy === "next10Days"}
                              direction={sortBy === "next10Days" ? sortDir : "desc"}
                              onClick={() => handleSort("next10Days")}
                              sx={{ "& .MuiTableSortLabel-icon": { opacity: 1 } }}
                            >
                              Finishing in 10 Days
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="center">
                            <TableSortLabel
                              active={sortBy === "next10to20Days"}
                              direction={sortBy === "next10to20Days" ? sortDir : "desc"}
                              onClick={() => handleSort("next10to20Days")}
                              sx={{ "& .MuiTableSortLabel-icon": { opacity: 1 } }}
                            >
                              10–20 Days
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="center">
                            <TableSortLabel
                              active={sortBy === "supply20PlusDays"}
                              direction={sortBy === "supply20PlusDays" ? sortDir : "desc"}
                              onClick={() => handleSort("supply20PlusDays")}
                              sx={{ "& .MuiTableSortLabel-icon": { opacity: 1 } }}
                            >
                              20+ Days
                            </TableSortLabel>
                          </TableCell>
                          {UNKNOWN_BUCKETS.map(([key, label]) => (
                            <TableCell key={key} align="center" sx={{ fontWeight: 700 }}>
                              <TableSortLabel active={sortBy === key} direction={sortBy === key ? sortDir : "desc"} onClick={() => handleSort(key)}>{label}</TableSortLabel>
                            </TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {sortedExperts.map((r) => (
                          <TableRow key={r.healthExpert} hover>
                            <TableCell>{r.healthExpert}</TableCell>
                            <TableCell align="center" sx={{ fontWeight: 700 }}>{r.totalActiveCustomers || 0}</TableCell>
                            <TableCell align="center">
                              <Typography sx={{ fontWeight: 700, lineHeight: 1.1 }}>{r.finished || 0}</Typography>
                              <Typography variant="caption" sx={{ color: "#64748B", lineHeight: 1.1 }}>
                                ({pct(r.finished, r.totalActiveCustomers)})
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Typography sx={{ fontWeight: 700, lineHeight: 1.1 }}>{r.next10Days || 0}</Typography>
                              <Typography variant="caption" sx={{ color: "#64748B", lineHeight: 1.1 }}>
                                ({pct(r.next10Days, r.totalActiveCustomers)})
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Typography sx={{ fontWeight: 700, lineHeight: 1.1 }}>{r.next10to20Days || 0}</Typography>
                              <Typography variant="caption" sx={{ color: "#64748B", lineHeight: 1.1 }}>
                                ({pct(r.next10to20Days, r.totalActiveCustomers)})
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Typography sx={{ fontWeight: 700, lineHeight: 1.1 }}>{r.supply20PlusDays || 0}</Typography>
                              <Typography variant="caption" sx={{ color: "#64748B", lineHeight: 1.1 }}>
                                ({pct(r.supply20PlusDays, r.totalActiveCustomers)})
                              </Typography>
                            </TableCell>
                            {UNKNOWN_BUCKETS.map(([key]) => (
                              <TableCell key={key} align="center">
                                <Typography sx={{ fontWeight: 700 }}>{r[key] || 0}</Typography>
                                <Typography variant="caption">({pct(r[key], r.totalActiveCustomers)})</Typography>
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
