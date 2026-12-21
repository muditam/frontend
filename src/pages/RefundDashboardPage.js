import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, InputAdornment, MenuItem, Paper, Skeleton, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import HourglassEmptyRoundedIcon from '@mui/icons-material/HourglassEmptyRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import CurrencyRupeeRoundedIcon from '@mui/icons-material/CurrencyRupeeRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';

const api = axios.create({ baseURL: (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, ''), withCredentials: true, timeout: 20000 });
const STATUSES = {
  queued: ['Queued', 'default'], pending: ['Processing', 'info'], processed: ['Refunded', 'success'],
  failed: ['Failed', 'error'], review_required: ['Needs review', 'warning'], ignored: ['Ignored', 'default'],
};
const money = value => typeof value === 'number' && Number.isFinite(value)
  ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value) : '—';
const dateTime = value => value && Number.isFinite(new Date(value).getTime())
  ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '—';
const istDay = value => new Date(value.getTime() + 19800000).toISOString().slice(0, 10);
const defaultFilters = () => ({ from: istDay(new Date(Date.now() - 29 * 86400000)), to: istDay(new Date()), status: '', search: '', limit: 25 });
const STATUS_TONES = {
  queued: ['#475569', '#f1f5f9'], pending: ['#1d4ed8', '#eff6ff'], processed: ['#166534', '#ecfdf3'],
  failed: ['#b91c1c', '#fef2f2'], review_required: ['#92400e', '#fffbeb'], ignored: ['#475569', '#f1f5f9'],
};
const statusChip = status => {
  const [color, bgcolor] = STATUS_TONES[status] || STATUS_TONES.ignored;
  return <Chip size="small" label={STATUSES[status]?.[0] || status}
    icon={<Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'currentColor' }} />}
    sx={{ color, bgcolor, fontWeight: 600, borderRadius: 1.5, px: 0.5, '& .MuiChip-icon': { color: 'inherit', ml: 1 } }} />;
};

export default function RefundDashboardPage() {
  const [filters, setFilters] = useState(defaultFilters);
  const [draft, setDraft] = useState(filters);
  const [cursors, setCursors] = useState([null]);
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const requestId = useRef(0);
  const cursor = cursors[page];

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    setSelected(null);
    api.get('/api/refunds', { params: { ...filters, ...(cursor ? { cursor } : {}) }, signal: controller.signal })
      .then(response => {
        if (controller.signal.aborted || id !== requestId.current) return;
        if (!Array.isArray(response.data?.items) || !response.data?.summary || !Number.isFinite(response.data?.total)) {
          throw new Error('Invalid refund response');
        }
        setData(response.data);
      })
      .catch(err => {
        if (controller.signal.aborted || id !== requestId.current || axios.isCancel(err)) return;
        setError(err.response?.data?.message || 'Refunds could not be loaded. Please retry.');
      })
      .finally(() => { if (!controller.signal.aborted && id === requestId.current) setLoading(false); });
    return () => { controller.abort(); };
  }, [filters, cursor, refresh]);

  const resetPage = () => { setPage(0); setCursors([null]); setData(null); setSelected(null); setLoading(true); };
  const apply = event => {
    event.preventDefault();
    resetPage();
    setFilters({ ...draft, search: draft.search.trim() });
  };
  const reload = () => { resetPage(); setRefresh(value => value + 1); };
  const change = key => event => setDraft(value => ({ ...value, [key]: event.target.value }));
  const totals = data?.summary;
  const reviewCount = (totals?.failed?.count || 0) + (totals?.review_required?.count || 0);
  const refundedAmount = totals?.processed?.count > 0 && totals.processed.unknownAmounts === totals.processed.count ? null : totals?.processed?.amount;
  const cards = [
    ['Matching refunds', data?.total, ReceiptLongRoundedIcon, '#4f46e5', '#eef2ff', 'In selected period'],
    ['Queued', totals?.queued?.count, HourglassEmptyRoundedIcon, '#64748b', '#f1f5f9', 'Awaiting processing'],
    ['Processing', totals?.pending?.count, SyncRoundedIcon, '#2563eb', '#eff6ff', 'Refund in progress'],
    ['Needs attention', data ? reviewCount : null, ReportProblemOutlinedIcon, '#b45309', '#fffbeb', 'Failed or needs review'],
    ['Refunded amount', data ? money(refundedAmount) : null, CurrencyRupeeRoundedIcon, '#ffffff', '#ffffff1a', ''],
  ];

  return <Box sx={{ p: { xs: 2, md: 3, xl: 4 }, maxWidth: 1700, mx: 'auto', color: '#172b4d',
    '& .MuiButton-root': { textTransform: 'none', borderRadius: 2, fontWeight: 600 },
    '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#fff' } }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2} mb={3.5}>
      <Stack direction="row" gap={1.75} alignItems="center">
        <Box sx={{ display: { xs: 'none', sm: 'grid' }, placeItems: 'center', width: 52, height: 52, borderRadius: 3, bgcolor: '#eef2ff', color: '#4f46e5' }}><ReceiptLongRoundedIcon /></Box>
        <Box><Typography variant="overline" sx={{ color: '#64748b', letterSpacing: 1.7, lineHeight: 1.6, fontWeight: 700 }}>Payments</Typography>
          <Typography component="h1" sx={{ fontSize: { xs: 25, md: 30 }, fontWeight: 750, letterSpacing: '-0.7px', lineHeight: 1.3 }}>Refund Dashboard</Typography>
          <Typography variant="body2" color="text.secondary" mt={0.5}>Track Shopify refunds handled through Razorpay</Typography></Box>
      </Stack>
      <Button startIcon={<RefreshIcon />} onClick={reload} disabled={loading} variant="outlined" sx={{ borderColor: '#dbe2ec', color: '#334155', bgcolor: '#fff', px: 2.5, py: 1 }}>Refresh</Button>
    </Stack>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(5, minmax(0, 1fr))' }, gap: 1.5, mb: 2 }}>
      {cards.map(([label, value, Icon, color, bgcolor, caption]) => {
        const featured = label === 'Refunded amount';
        return <Paper key={label} elevation={0} sx={{ p: 1.5, borderRadius: 2.5, border: '1px solid',
          borderColor: featured ? '#172b4d' : '#e2e8f0', gridColumn: featured ? { xs: 'span 2', sm: 'auto' } : 'auto',
          background: featured ? 'linear-gradient(120deg, #172b4d, #244b68)' : '#fff', color: featured ? '#fff' : '#172b4d',
          boxShadow: featured ? '0 6px 18px #172b4d12' : '0 2px 6px #172b4d03' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Typography variant="body2" sx={{ color: featured ? '#dae6f3' : '#64748b', fontWeight: 600, fontSize: 12 }}>{label}</Typography>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 1.5, color, bgcolor, flexShrink: 0 }}><Icon sx={{ fontSize: 16 }} /></Box>
          </Stack>
          <Typography component="div" sx={{ fontSize: 24, fontWeight: 750, letterSpacing: '-0.5px', my: 0.5, lineHeight: 1.2, overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}>
            {loading ? <Skeleton width="60%" sx={{ bgcolor: featured ? '#ffffff26' : undefined }} /> : value ?? '—'}
          </Typography>
          <Typography variant="caption" sx={{ color: featured ? '#dae6f3' : '#64748b' }}>
            {featured ? data ? `${totals?.processed?.count || 0} refunded${totals?.processed?.unknownAmounts ? ` · ${totals.processed.unknownAmounts} amounts unavailable` : ''}` : 'Completed refunds' : caption}
          </Typography>
        </Paper>;
      })}
    </Box>
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, mb: 2, borderColor: '#e2e8f0' }} component="form" aria-label="Refund filters" onSubmit={apply}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'minmax(220px, 1.5fr) minmax(145px, 1fr) minmax(145px, 1fr) minmax(155px, 1fr) auto' }, gap: 1.5, alignItems: 'center' }}>
        <TextField label="Order / payment / refund ID" placeholder="e.g. MA123 or rfnd_…" size="small" value={draft.search} onChange={change('search')}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ fontSize: 20, color: '#94a3b8' }} /></InputAdornment> }} inputProps={{ maxLength: 100 }} />
        <TextField label="From (IST)" type="date" size="small" required value={draft.from} onChange={change('from')} InputLabelProps={{ shrink: true }} />
        <TextField label="To (IST)" type="date" size="small" required value={draft.to} onChange={change('to')} InputLabelProps={{ shrink: true }} />
        <TextField select label="Status" value={draft.status} onChange={change('status')} size="small" InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }}>
          <MenuItem value="">All statuses</MenuItem>
          {Object.entries(STATUSES).map(([value, [label]]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
        <Stack direction="row" gap={1}>
        <Button type="submit" variant="contained" disableElevation disabled={loading} sx={{ bgcolor: '#172b4d', '&:hover': { bgcolor: '#244b68' }, whiteSpace: 'nowrap', px: 2 }}>Apply filters</Button>
        <Button disabled={loading} onClick={() => { const next = defaultFilters(); setDraft(next); setFilters(next); resetPage(); }}>Clear</Button>
        </Stack>
      </Box>
    </Paper>
    {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={reload}>Retry</Button>}>{error}</Alert>}
    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', borderColor: '#e2e8f0' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2} sx={{ px: 2.5, py: 2.25 }}>
        <Box><Typography variant="subtitle1" fontWeight={700}>Refund activity</Typography><Typography variant="caption" color="text.secondary">Most recent refunds first</Typography></Box>
        <Chip label={data?.scope === 'own' ? 'My refunds' : data?.scope === 'all' ? 'All refunds' : 'Razorpay'} size="small" variant="outlined" sx={{ borderColor: '#e2e8f0', color: '#64748b', borderRadius: 1.5 }} />
      </Stack>
      <TableContainer>
        <Table aria-label="Refunds" size="small" sx={{ minWidth: 960, '& th': { bgcolor: '#f8fafc', fontWeight: 700, color: '#64748b', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, whiteSpace: 'nowrap' }, '& td, & th': { py: 2, px: 2.5, borderColor: '#edf1f6' }, '& tbody tr:last-child td': { borderBottom: 0 } }}>
          <TableHead><TableRow>{['Created (IST)', 'Order', 'Customer', 'Refund amount', 'Status', 'Refund ID', 'Details'].map(label => <TableCell key={label} align={label === 'Refund amount' || label === 'Details' ? 'right' : 'left'}>{label}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {loading ? <TableRow><TableCell colSpan={7} align="center"><Box sx={{ py: 5 }}><CircularProgress size={28} aria-label="Loading refunds" /><Typography variant="body2" color="text.secondary" mt={2}>Loading refund activity…</Typography></Box></TableCell></TableRow>
              : !data?.items?.length ? <TableRow><TableCell colSpan={7} align="center"><Stack alignItems="center" spacing={1.5} sx={{ py: 5 }}><Box sx={{ display: 'grid', placeItems: 'center', width: 56, height: 56, bgcolor: '#f1f5f9', borderRadius: '50%', color: '#94a3b8' }}><ReceiptLongRoundedIcon /></Box><Typography fontWeight={600}>{error ? 'Refund data is unavailable.' : 'No refunds found for these filters.'}</Typography>{!error && <Typography variant="body2" color="text.secondary">Try another date range or clear your filters.</Typography>}</Stack></TableCell></TableRow>
              : data.items.map(row => <TableRow key={row.id} hover>
                <TableCell sx={{ whiteSpace: 'nowrap', color: '#64748b', fontSize: 12 }}>{dateTime(row.createdAt)}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 700, color: '#334155' }}>{row.orderName || row.orderId || '—'}</TableCell>
                <TableCell><Stack direction="row" spacing={1.25} alignItems="center"><Avatar aria-hidden="true" sx={{ width: 34, height: 34, fontSize: 12, fontWeight: 700, color: '#64748b', bgcolor: '#f1f5f9' }}>{row.customerName?.trim()?.[0]?.toUpperCase() || '—'}</Avatar><Box><Typography variant="body2" fontWeight={600}>{row.customerName || '—'}</Typography><Typography variant="caption" color="text.secondary">{row.phone || ''}</Typography></Box></Stack></TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{money(row.amount)}</TableCell>
                <TableCell>{statusChip(row.status)}</TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere', fontFamily: 'monospace', fontSize: 12, color: '#64748b', maxWidth: 220 }}>{row.providerRefundId || row.refundId || '—'}</TableCell>
                <TableCell align="right"><Button size="small" endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: '15px !important' }} />} aria-label={`View refund ${row.refundId || row.id}`} onClick={() => setSelected(row)} sx={{ color: '#4f46e5' }}>View</Button></TableCell>
              </TableRow>)}
          </TableBody>
        </Table>
      </TableContainer>
      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={2} p={2.5} sx={{ borderTop: '1px solid #edf1f6', bgcolor: '#fafbfd' }}>
        <Typography variant="body2" color="text.secondary">{data ? `Total refunds: ${data.total}` : 'Total refunds: —'}</Typography>
        <Stack direction="row" flexWrap="wrap" justifyContent="flex-end" alignItems="center" gap={1} sx={{ maxWidth: '100%' }}>
          <TextField select size="small" label="Rows" value={filters.limit} disabled={loading} sx={{ minWidth: 85 }} onChange={event => {
            const limit = Number(event.target.value); setFilters(value => ({ ...value, limit })); setDraft(value => ({ ...value, limit })); resetPage();
          }}>{[25, 50, 100].map(size => <MenuItem key={size} value={size}>{size}</MenuItem>)}</TextField>
          <Button startIcon={<ChevronLeftRoundedIcon />} disabled={loading || page === 0} onClick={() => { setLoading(true); setData(null); setPage(value => value - 1); }}>Previous</Button>
          <Typography variant="body2" sx={{ px: 1, whiteSpace: 'nowrap', color: '#64748b' }}>Page {page + 1}</Typography>
          <Button endIcon={<ChevronRightRoundedIcon />} disabled={loading || !data?.nextCursor} onClick={() => {
            setCursors(value => [...value.slice(0, page + 1), data.nextCursor]); setLoading(true); setData(null); setPage(value => value + 1);
          }}>Next</Button>
        </Stack>
      </Stack>
    </Paper>
    <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm" aria-labelledby="refund-details-title" PaperProps={{ sx: { borderRadius: 4 } }}>
      <DialogTitle id="refund-details-title" sx={{ fontWeight: 700, px: 3, py: 2.5, color: '#172b4d' }}>Refund details</DialogTitle>
      <DialogContent dividers sx={{ p: { xs: 2, sm: 3 }, borderColor: '#edf1f6' }}>
        {selected && <>
          <Stack direction="row" justifyContent="space-between" mb={3} alignItems="center" gap={2} sx={{ p: 2.5, borderRadius: 3, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}><Box><Typography variant="caption" color="text.secondary">Refund amount</Typography><Typography variant="h4" sx={{ fontWeight: 750, color: '#172b4d', mt: 0.5, overflowWrap: 'anywhere' }}>{money(selected.amount)}</Typography></Box>{statusChip(selected.status)}</Stack>
          <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '115px minmax(0, 1fr)', sm: '150px minmax(0, 1fr)' }, columnGap: 2, '& dt': { color: 'text.secondary' }, '& dd': { m: 0, overflowWrap: 'anywhere', fontWeight: 500 }, '& dt, & dd': { py: 1.5, borderBottom: '1px solid #f1f5f9' } }}>
            {[
              ['Order', selected.orderName || selected.orderId], ['Customer', selected.customerName], ['Phone', selected.phone],
              ['Shopify refund ID', selected.refundId], ['Razorpay payment', selected.paymentId], ['Razorpay refund', selected.providerRefundId],
              ['Created (IST)', dateTime(selected.createdAt)], ['Updated (IST)', dateTime(selected.updatedAt)], ['Attempts', selected.attempts],
            ].map(([label, value]) => <React.Fragment key={label}><Typography component="dt" variant="body2">{label}</Typography><Typography component="dd" variant="body2">{value ?? '—'}</Typography></React.Fragment>)}
          </Box>
          {selected.lastError && <Alert severity={selected.status === 'failed' || selected.status === 'review_required' ? 'warning' : 'info'} sx={{ mt: 3, overflowWrap: 'anywhere' }}>Latest processing note: {selected.lastError}</Alert>}
        </>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={() => setSelected(null)} variant="outlined" sx={{ textTransform: 'none', borderRadius: 2 }}>Close</Button></DialogActions>
    </Dialog>
  </Box>;
}
