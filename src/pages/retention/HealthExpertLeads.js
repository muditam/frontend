import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';

const api = axios.create({
  baseURL: (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, ''),
  withCredentials: true,
});

const PAGE_SIZE = 50;

function formatDate(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export default function HealthExpertLeads() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ items: [], total: 0, page: 1, search: '', hasMore: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retentionAgents, setRetentionAgents] = useState([]);
  const [agentsLoaded, setAgentsLoaded] = useState(false);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState('');
  const [assignmentError, setAssignmentError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get('/api/health-expert/review-leads', {
      params: { page, search: query || undefined },
      signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ ...data, search: query });
    }).catch((requestError) => {
      if (!controller.signal.aborted) {
        setError(requestError.response?.data?.message || 'Could not load Health Expert leads. Please retry.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [page, query, revision]);

  const resultsAreStale = loading || result.page !== page || result.search !== query || search.trim() !== query;
  const displayedPage = Number(result.page || 1);
  const first = result.total ? (displayedPage - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(displayedPage * PAGE_SIZE, result.total || 0);

  const loadRetentionAgents = async () => {
    if (agentsLoaded || agentsLoading) return;
    setAssignmentError('');
    setAgentsLoading(true);
    try {
      const { data } = await api.get('/api/health-expert/review-agents');
      const agents = Array.isArray(data?.items) ? data.items : [];
      setRetentionAgents(agents);
      setAgentsLoaded(true);
    } catch (requestError) {
      setAssignmentError(requestError.response?.data?.message || 'Could not load active Retention Agents. Please retry.');
    } finally {
      setAgentsLoading(false);
    }
  };

  const saveAssignment = async (lead, retentionAgentId) => {
    if (!lead?._id || !retentionAgentId || assignmentSaving || resultsAreStale) return;
    setAssignmentSaving(lead._id);
    setAssignmentError('');
    try {
      await api.patch(`/api/health-expert/review-leads/${lead._id}/assignment`, {
        retentionAgentId,
      });
      setResult((current) => {
        const total = Math.max(0, Number(current.total || 0) - 1);
        return {
          ...current,
          items: current.items.filter((item) => item._id !== lead._id),
          total,
          hasMore: page * PAGE_SIZE < total,
        };
      });
      if (result.items.length === 1 && page > 1) setPage((value) => Math.max(1, value - 1));
      else setRevision((value) => value + 1);
    } catch (requestError) {
      setAssignmentError(requestError.response?.data?.message || 'Could not assign this lead. Please retry.');
    } finally {
      setAssignmentSaving('');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f7fb', p: { xs: 2, md: 4 } }}>
      <Box sx={{ maxWidth: 1500, mx: 'auto' }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'space-between', flexDirection: { xs: 'column', md: 'row' }, mb: 3 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#17243d' }}>Health Expert Leads</Typography>
            <Typography sx={{ color: '#64748b', mt: 0.5 }}>
              Leads marked not interested or not reached after seven days of call attempts.
            </Typography>
          </Box>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={() => setRevision((value) => value + 1)} disabled={loading}>
            Refresh
          </Button>
        </Box>

        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3, borderColor: '#dbe4f0' }}>
          <Box sx={{ display: 'flex', alignItems: { xs: 'stretch', md: 'center' }, gap: 2, flexDirection: { xs: 'column', md: 'row' } }}>
            <TextField
              size="small"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, phone or Health Expert"
              inputProps={{ 'aria-label': 'Search Health Expert leads' }}
              sx={{ width: { xs: '100%', md: 420 } }}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
            />
            <Typography sx={{ ml: { md: 'auto' }, color: '#475569', fontWeight: 700 }}>
              {Number(result.total || 0).toLocaleString('en-IN')} leads
            </Typography>
          </Box>
        </Paper>

        {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => setRevision((value) => value + 1)}>Retry</Button>}>{error}</Alert>}
        {assignmentError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setAssignmentError('')}>{assignmentError}</Alert>}

        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3, borderColor: '#dbe4f0' }}>
          <Table sx={{ minWidth: 980 }} aria-label="Health Expert leads requiring attention">
            <TableHead>
              <TableRow sx={{ bgcolor: '#eef3fa' }}>
                <TableCell sx={{ fontWeight: 800 }}>Customer</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Assigned Sales Agent</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Latest call outcome</TableCell>
                <TableCell align="center" sx={{ fontWeight: 800 }}>Attempts</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Retention Agent</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Outreach started</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Last updated</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && !result.items.length && (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 8 }}><CircularProgress size={28} /></TableCell></TableRow>
              )}
              {!loading && !error && !result.items.length && (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 8, color: '#64748b' }}>No leads match these conditions.</TableCell></TableRow>
              )}
              {result.items.map((lead) => {
                return (
                  <TableRow key={lead._id} hover>
                    <TableCell>
                      <Typography sx={{ fontWeight: 750 }}>{lead.name || 'Unnamed customer'}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {lead.contactNumber || 'No phone'}{lead.orderId ? ` (${lead.orderId})` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>{lead.agentAssigned || '—'}</TableCell>
                    <TableCell>{lead.healthExpertOutreach?.current?.outcome || '—'}</TableCell>
                    <TableCell align="center">{Number(lead.callAttempts || 0)}</TableCell>
                    <TableCell>
                      <FormControl size="small" sx={{ minWidth: 190 }} disabled={resultsAreStale || Boolean(assignmentSaving)}>
                        <Select
                          value={retentionAgents.find((agent) => agent.fullName === lead.assignedRetentionAgent)?.id || ''}
                          displayEmpty
                          onOpen={loadRetentionAgents}
                          onChange={(event) => saveAssignment(lead, event.target.value)}
                          renderValue={() => assignmentSaving === lead._id
                            ? 'Assigning…'
                            : (lead.assignedRetentionAgent || '—')}
                          inputProps={{ 'aria-label': `Retention Agent for ${lead.name || 'lead'}` }}
                        >
                          <MenuItem disabled value="" sx={{ display: 'none' }}>
                            {lead.assignedRetentionAgent || '—'}
                          </MenuItem>
                          {agentsLoading && <MenuItem disabled value="__loading">Loading active agents…</MenuItem>}
                          {!agentsLoading && agentsLoaded && !retentionAgents.length && (
                            <MenuItem disabled value="__empty">No active Retention Agents found</MenuItem>
                          )}
                          {retentionAgents.map((agent) => (
                            <MenuItem key={agent.id} value={agent.id}>{agent.fullName}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </TableCell>
                    <TableCell>{formatDate(lead.healthExpertOutreach?.startedAt)}</TableCell>
                    <TableCell>{formatDate(lead.healthExpertOutreach?.current?.updatedAt)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2, mt: 2 }}>
          <Typography color="text.secondary" aria-live="polite">
            {resultsAreStale ? `Updating results${result.total ? ` · showing page ${displayedPage}` : ''}…` : `${first}–${last} of ${Number(result.total || 0).toLocaleString('en-IN')}`}
          </Typography>
          <Button variant="outlined" disabled={loading || page === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
          <Button variant="outlined" disabled={loading || !result.hasMore} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </Box>

      </Box>
    </Box>
  );
}
