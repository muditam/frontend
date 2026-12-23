import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, MenuItem, Paper, Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
const BASE = (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, '') + '/api/whatsapp/template-reviews';
const ACCENT = '#087f77';
const BORDER = '#e2e8ef';
const STATES = {
  watching: ['Monitoring', 'neutral'], needs_context: ['Needs context', 'warning'],
  draft_queued: ['Draft queued', 'info'], generating: ['Creating revision', 'info'],
  review: ['Review', 'info'], submit_queued: ['Submission queued', 'info'],
  submitting: ['Submitting', 'info'], submission_unknown: ['Verifying submission', 'warning'],
  pending: ['Awaiting Meta', 'info'], cooldown: ['Waiting to retry', 'warning'],
  active: ['Active', 'success'], flagged: ['Needs attention', 'warning'], dismissed: ['Dismissed', 'neutral'],
};
const TONES = {
  neutral: { color: '#526175', backgroundColor: '#eef2f6' },
  success: { color: '#087257', backgroundColor: '#e7f5ef' },
  warning: { color: '#98600b', backgroundColor: '#fff3dc' },
  info: { color: '#315fa5', backgroundColor: '#edf3fd' },
};
const dateFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true,
});
const formatDate = value => {
  if (!value) return 'Not yet';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? `${dateFormat.format(date)} IST` : '—';
};
const label = value => STATES[value]?.[0] || String(value || '').replace(/_/g, ' ');
const buttonSx = { textTransform: 'none', fontWeight: 600, borderRadius: 2, boxShadow: 'none' };
function StatusChip({ state }) {
  return <Chip size="small" label={label(state)} sx={{ ...TONES[STATES[state]?.[1] || 'neutral'], fontWeight: 600, fontSize: 11.5, borderRadius: 1.5 }} />;
}
const body = item => (item?.source || item?.original)?.components?.find(c => c.type === 'BODY')?.text || '';
export function ChangedText({ original = '', revised = '' }) {
  let start = 0, end = 0;
  while (start < Math.min(original.length, revised.length) && original[start] === revised[start]) start++;
  while (end < Math.min(original.length, revised.length) - start && original[original.length - 1 - end] === revised[revised.length - 1 - end]) end++;
  return <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{revised.slice(0, start)}<mark style={{ background: '#d5f2e6', color: '#175d49', borderRadius: 3 }}>{revised.slice(start, end ? -end : undefined)}</mark>{end ? revised.slice(-end) : ''}</span>;
}
export default function TemplateReviewsPage({ onBack }) {
  const [data, setData] = useState(null), [state, setState] = useState('');
  const [page, setPage] = useState(0), [rowsPerPage, setRowsPerPage] = useState(30);
  const [pageCursors, setPageCursors] = useState(['']);
  const cursor = pageCursors[page] || '';
  const [refresh, setRefresh] = useState(0), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [selected, setSelected] = useState(null), [context, setContext] = useState('');
  const [busy, setBusy] = useState(false);
  const draft = selected?.draft || '';
  const seq = useRef(0), mutation = useRef(null);
  useEffect(() => () => mutation.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController(), id = ++seq.current;
    setLoading(true); setError(''); setSelected(null); setData(null);
    axios.get(BASE, { params: { limit: rowsPerPage, ...(state ? { state } : {}), ...(cursor ? { before: cursor } : {}) }, withCredentials: true, timeout: 15000, signal: controller.signal })
      .then(r => { if (id === seq.current && !controller.signal.aborted) setData(r.data); })
      .catch(e => { if (id === seq.current && !controller.signal.aborted) setError(e.response?.data?.message || 'Reviews could not be loaded. Please retry.'); })
      .finally(() => { if (id === seq.current && !controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [state, cursor, refresh, rowsPerPage]);
  async function act(path, payload) {
    if (mutation.current) return;
    const controller = new AbortController(); mutation.current = controller;
    setBusy(true); setError('');
    try {
      await axios.post(BASE + path, payload, { withCredentials: true, timeout: 15000, signal: controller.signal });
      if (!controller.signal.aborted) { setSelected(null); setRefresh(x => x + 1); }
    } catch (e) { if (!controller.signal.aborted) setError(e.response?.data?.message || 'Action could not be confirmed. Refresh before trying again.'); }
    finally { mutation.current = null; if (!controller.signal.aborted) setBusy(false); }
  }
  function open(item) { setSelected(item); setContext(item.context || ''); }
  function resetPages() { setPage(0); setPageCursors(['']); }
  function changePage(_, nextPage) {
    if (loading || busy) return;
    if (nextPage === page + 1 && data?.next) {
      setPageCursors(previous => [...previous.slice(0, page + 1), data.next]);
      setPage(nextPage);
    } else if (nextPage === page - 1 && nextPage >= 0) setPage(nextPage);
  }
  const ready = data?.configured && data?.control?.enabled && data?.control?.baselineDone;
  const items = data?.items || [];
  const monitorLabel = !data ? 'Checking monitoring…' : !data.configured ? 'Monitoring unavailable'
    : !data.control?.enabled ? 'Monitoring paused' : !data.control.baselineDone ? 'Capturing templates' : 'Monitoring enabled';
  return <Box sx={{ p: { xs: 2, md: 3 }, background: '#f7f9fc', color: '#172c43', minHeight: '65vh', '& .MuiButton-root': buttonSx }}>
    {onBack && <Button startIcon={<ArrowBackRounded />} disabled={busy} onClick={onBack} sx={{ color: '#64748b', mb: 1.5, px: 0 }}>Back to templates</Button>}
    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap" mb={2.5}>
      <Stack direction="row" alignItems="center" gap={1.5}>
        <Box sx={{ display: { xs: 'none', sm: 'grid' }, placeItems: 'center', width: 46, height: 46, borderRadius: 3, bgcolor: '#e3f3ef', color: ACCENT }}><DescriptionOutlined /></Box>
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: 24, md: 28 }, fontWeight: 700, letterSpacing: '-0.6px' }}>Template Reviews</Typography>
          <Typography variant="body2" color="text.secondary">Track category changes and manage template revisions.</Typography>
        </Box>
      </Stack>
      <Button variant="outlined" startIcon={<RefreshRounded />} disabled={loading || busy} onClick={() => setRefresh(x => x + 1)} sx={{ borderColor: BORDER, color: '#33465c', bgcolor: 'white' }}>Refresh</Button>
    </Stack>
    {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}<Button onClick={() => setRefresh(x => x + 1)} disabled={busy}>Refresh</Button></Alert>}
    {data && !data.configured && <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>Monitoring is not enabled in deployment configuration. No drafts or templates are being created.</Alert>}
    {data && !data.submissionVerified && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>Submission is locked until the TrustSignal creation contract is verified. Reviews can still be prepared when monitoring is enabled.</Alert>}
    {data?.control?.error && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>{data.control.error}</Alert>}

    <Paper variant="outlined" sx={{ borderColor: BORDER, borderRadius: 3, p: 2, mb: 2 }}>
      <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ xs: 'stretch', md: 'center' }} justifyContent="space-between" gap={2}>
        <Box>
          <Stack direction="row" alignItems="center" gap={1}>
            <Box aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ready ? '#189879' : '#9aa8b8' }} />
            <Typography variant="body2" fontWeight={700}>{monitorLabel}</Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, ml: 2 }}>
            Existing and new templates · Up to 2 submissions per template
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap">
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ color: '#758398' }}>
            <ScheduleRounded sx={{ fontSize: 16 }} />
            <Typography variant="caption">Last check: {formatDate(data?.control?.lastPollAt)}</Typography>
          </Stack>
          <Button variant="outlined" size="small" startIcon={data?.control?.enabled ? <PauseRounded /> : <PlayArrowRounded />} disabled={!data?.configured || busy || loading}
            sx={{ color: ACCENT, borderColor: '#c5dfd9' }} onClick={() => act('/monitor', { enabled: !data.control?.enabled })}>
            {data?.control?.enabled ? 'Pause monitoring' : data?.control ? 'Resume monitoring' : 'Start monitoring templates'}
          </Button>
        </Stack>
      </Stack>
    </Paper>

    <Paper variant="outlined" sx={{ borderColor: BORDER, borderRadius: 3, overflow: 'hidden' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" gap={2} sx={{ p: 2.25 }}>
        <Box><Typography fontWeight={700}>Review queue</Typography><Typography variant="caption" color="text.secondary">Open a template to compare its content and review progress.</Typography></Box>
        <TextField select size="small" label="Review status" value={state} disabled={busy} sx={{ minWidth: 220, '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: 13 } }} onChange={e => { setState(e.target.value); resetPages(); }}>
          <MenuItem value="">All statuses</MenuItem>
          {Object.keys(STATES).map(s => <MenuItem key={s} value={s}>{label(s)}</MenuItem>)}
        </TextField>
      </Stack>
      <TableContainer><Table size="small" aria-label="Template review queue" aria-busy={loading} sx={{ minWidth: 820,
        '& th': { background: '#f8fafc', color: '#68788d', fontSize: 10.5, textTransform: 'uppercase', fontWeight: 700, letterSpacing: '.6px', py: 1.5, borderColor: BORDER },
        '& td': { borderColor: '#edf1f5', py: 2, fontSize: 13 }, '& tr:last-child td': { borderBottom: 0 },
      }}>
        <TableHead><TableRow>{['Template', 'Category / status', 'Review', 'Attempts', 'Next review', 'Action'].map(h => <TableCell key={h} sx={{ px: 2.25 }}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {loading ? <TableRow><TableCell colSpan={6} sx={{ p: 3 }}>
            <Typography role="status" variant="body2" color="text.secondary" mb={1}>Loading reviews…</Typography>
            {[0, 1, 2].map(i => <Skeleton key={i} height={45} sx={{ mb: 0.5 }} />)}
          </TableCell></TableRow> : !items.length ? <TableRow><TableCell colSpan={6}>
            <Stack alignItems="center" spacing={1} sx={{ py: 5, textAlign: 'center' }}>
              <DescriptionOutlined sx={{ color: '#93a3b6', fontSize: 36 }} />
              <Typography fontWeight={600}>{error ? 'Results unavailable' : 'No templates match this view.'}</Typography>
              <Typography variant="body2" color="text.secondary">{error ? 'Refresh to try again.' : state ? 'Choose another status to see more templates.' : 'Templates will appear after the next successful monitoring check.'}</Typography>
            </Stack>
          </TableCell></TableRow> : items.map(item => <TableRow key={item._id} hover sx={{ '&:hover': { bgcolor: '#fbfdfc' } }}>
            <TableCell sx={{ px: 2.25, width: '34%', minWidth: 230, maxWidth: 380 }}>
              <Typography variant="body2" sx={{ fontWeight: 650, overflowWrap: 'anywhere', color: '#253c51' }}>{item.original.name}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ maxWidth: 340, my: 0.5 }}>{body(item) || 'No message preview'}</Typography>
              <Typography variant="caption" sx={{ color: '#8b98a9', textTransform: 'uppercase', fontSize: 10.5 }}>{item.original.language}</Typography>
            </TableCell>
            <TableCell sx={{ px: 2.25 }}>
              <Chip size="small" label={item.lastCategory || 'Unknown'} sx={{ ...(item.lastCategory === 'UTILITY' ? TONES.success : TONES.neutral), fontSize: 10.5, fontWeight: 700, height: 23, borderRadius: 1 }} />
              <Typography variant="caption" color="text.secondary" display="block" mt={0.5} sx={{ textTransform: 'capitalize' }}>{String(item.lastStatus || 'Unknown').toLowerCase().replace(/_/g, ' ')}</Typography>
            </TableCell>
            <TableCell sx={{ px: 2.25 }}><StatusChip state={item.state} /></TableCell>
            <TableCell sx={{ px: 2.25, whiteSpace: 'nowrap' }}>
              <Stack direction="row" alignItems="center" gap={0.75}>
                {[1, 2].map(n => <Box key={n} aria-hidden="true" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: item.attempts.length >= n ? ACCENT : '#e3e9ee' }} />)}
                <Typography variant="caption" sx={{ ml: 0.5 }}>{item.attempts.length} / 2</Typography>
              </Stack>
            </TableCell>
            <TableCell sx={{ px: 2.25, color: '#64748b', minWidth: 120 }}>{item.state === 'cooldown' && item.dueAt ? formatDate(item.dueAt) : '—'}</TableCell>
            <TableCell sx={{ px: 2.25, whiteSpace: 'nowrap' }}><Button size="small" endIcon={<ArrowForwardRounded sx={{ fontSize: 16 }} />} disabled={busy} sx={{ color: ACCENT }} onClick={() => open(item)}>View review</Button></TableCell>
          </TableRow>)}
        </TableBody>
      </Table></TableContainer>
      <Divider />
      <TablePagination component="div" count={-1} page={page} rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[10, 30, 50, 100]} onPageChange={changePage}
        onRowsPerPageChange={event => { setRowsPerPage(Number(event.target.value)); resetPages(); }}
        SelectProps={{ disabled: loading || busy }}
        backIconButtonProps={{ disabled: page === 0 || loading || busy }}
        nextIconButtonProps={{ disabled: !data?.next || loading || busy }}
        labelDisplayedRows={() => loading ? 'Loading…' : !data ? 'Results unavailable' : `Page ${page + 1} · ${items.length} template${items.length === 1 ? '' : 's'}`}
        sx={{ mt: 1, borderRadius: 2, border: '1px solid #e7e2d5', backgroundColor: '#fff', boxShadow: '0 8px 18px rgba(17, 24, 39, 0.05)',
          '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { color: '#4b5563', fontSize: '0.82rem' },
          '& .MuiTablePagination-toolbar': { flexWrap: 'wrap', justifyContent: 'flex-end', rowGap: 0.5 },
        }} />
    </Paper>
    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5, px: 0.5 }}>WhatsApp Business account · {data?.waba || '1864617791448512'}</Typography>

    <Dialog open={Boolean(selected)} onClose={() => !busy && setSelected(null)} fullWidth maxWidth="lg" aria-labelledby="template-review-title" PaperProps={{ sx: { borderRadius: 3, m: { xs: 1, sm: 3 }, width: { xs: 'calc(100% - 16px)', sm: '100%' }, '& .MuiButton-root': buttonSx } }}>
      <DialogTitle component="div" sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="overline" sx={{ color: ACCENT, fontWeight: 700, letterSpacing: 1 }}>Template review</Typography>
            <Typography id="template-review-title" component="h2" sx={{ fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere', color: '#172c43', mb: 1 }}>{selected?.original?.name}</Typography>
            {selected && <StatusChip state={selected.state} />}
          </Box>
          <IconButton aria-label="Close review" disabled={busy} onClick={() => setSelected(null)} size="small"><CloseRounded /></IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ bgcolor: '#f8fafc', p: { xs: 2, sm: 3 } }}>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        {selected?.reason && <Alert severity={selected.state === 'flagged' ? 'warning' : 'info'} sx={{ mb: 2, borderRadius: 2 }}>{selected.reason}</Alert>}
        {selected?.providerIssue && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>{selected.providerIssue}</Alert>}
        {selected && <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, alignItems: 'stretch' }}>
            <Paper variant="outlined" sx={{ borderColor: BORDER, borderRadius: 2.5, overflow: 'hidden', minWidth: 0 }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2.5, py: 1.5, borderBottom: `1px solid ${BORDER}`, bgcolor: '#f1f5f9' }}><DescriptionOutlined sx={{ color: '#738499', fontSize: 18 }} /><Typography variant="subtitle2">Current source body</Typography></Stack>
              <Typography variant="body2" sx={{ p: 2.5, minHeight: 140, lineHeight: 1.85, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: '#34465c' }}>{body(selected) || 'No body content available.'}</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ borderColor: '#c6e6db', borderRadius: 2.5, overflow: 'hidden', minWidth: 0 }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid #d7ebe4', bgcolor: '#edf8f3' }}><AutoAwesomeOutlined sx={{ color: ACCENT, fontSize: 18 }} /><Typography variant="subtitle2" sx={{ color: ACCENT }}>Revised body · changes highlighted</Typography></Stack>
              <Box sx={{ p: 2.5, minHeight: 140, lineHeight: 1.85, fontSize: 14, color: '#34465c' }}>{draft ? <ChangedText original={body(selected)} revised={draft} /> : <Typography variant="body2" color="text.secondary">No revision has been generated yet.</Typography>}</Box>
            </Paper>
          </Box>
          <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>Header, footer, buttons and variables remain unchanged. Meta decides approval and category.</Typography>
          {selected.state === 'needs_context' && <Paper variant="outlined" sx={{ p: 2.5, mt: 2.5, borderColor: BORDER, borderRadius: 2.5 }}>
            <Typography fontWeight={700} mb={0.5}>Add service context</Typography>
            <Typography variant="body2" color="text.secondary">Help the revision reflect the actual customer request.</Typography>
            <TextField fullWidth multiline minRows={3} label="Actual service context" helperText="Describe the customer action or transaction triggering this message. Do not enter customer personal information." value={context} onChange={e => setContext(e.target.value)} inputProps={{ maxLength: 2000 }} disabled={busy} sx={{ mt: 2, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            <Stack direction="row" justifyContent="flex-end" mt={2}><Button variant="contained" sx={{ bgcolor: ACCENT, '&:hover': { bgcolor: '#066d66' } }} disabled={!ready || busy || context.trim().length < 20} onClick={() => act(`/${selected._id}/draft`, { version: selected.version, context })}>Save context &amp; start automation</Button></Stack>
          </Paper>}
          <Stack direction="row" gap={1} alignItems="center" sx={{ my: 2.5, color: '#64748b' }}><AutoAwesomeOutlined sx={{ fontSize: 17 }} /><Typography variant="body2">Eligible revisions are submitted automatically. No approval is needed.</Typography></Stack>
          <Typography variant="subtitle2" sx={{ color: '#33465c', mb: 1 }}>Submission history · {selected.attempts.length} / 2</Typography>
          {!selected.attempts.length && <Typography variant="body2" color="text.secondary" mb={2}>No submissions yet.</Typography>}
          {selected.attempts.map(a => <Paper key={a.number} variant="outlined" sx={{ p: 2, mb: 1.5, borderColor: BORDER, borderRadius: 2 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
              <Typography variant="subtitle2">Attempt {a.number} · {a.outcome}</Typography>
              <Typography variant="caption" color="text.secondary">{formatDate(a.queuedAt || a.approvedAt)}{a.automatic ? ' · Automatic' : ''}</Typography>
            </Stack>
            <Typography variant="caption" sx={{ color: ACCENT, overflowWrap: 'anywhere', display: 'block', mt: 0.5 }}>{a.name}</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', mt: 1.5, lineHeight: 1.8 }}>{a.body}</Typography>
          </Paper>)}
          {selected.state === 'flagged' && <Alert severity="warning" sx={{ mt: 2, borderRadius: 2 }}>Review this use case in WhatsApp Manager → Business Support → Template Category Updates. There are no further automatic submissions.</Alert>}
          <Box component="details" sx={{ mt: 2, borderTop: `1px solid ${BORDER}`, pt: 1.5, color: '#64748b', '& summary': { cursor: 'pointer', fontSize: 12, fontWeight: 600, py: 0.5 } }}>
            <summary>Current source components</summary><Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{JSON.stringify((selected.source || selected.original).components, null, 2)}</Box>
          </Box>
        </>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
        <Box>{selected && ['needs_context', 'draft_queued', 'review', 'submit_queued', 'flagged', 'cooldown'].includes(selected.state) && <Button color="inherit" disabled={!data?.configured || busy} onClick={() => act(`/${selected._id}/dismiss`, { version: selected.version })}>Dismiss</Button>}</Box>
        <Button variant="outlined" sx={{ borderColor: BORDER, color: '#33465c' }} disabled={busy} onClick={() => setSelected(null)}>Close</Button>
      </DialogActions>
    </Dialog>
  </Box>;
}
