import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
const BASE = (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, '') + '/api/whatsapp/template-reviews';
const label = value => String(value || '').replace(/_/g, ' ');
const body = item => item?.original?.components?.find(c => c.type === 'BODY')?.text || '';
export function ChangedText({ original = '', revised = '' }) {
  let start = 0, end = 0;
  while (start < Math.min(original.length, revised.length) && original[start] === revised[start]) start++;
  while (end < Math.min(original.length, revised.length) - start && original[original.length - 1 - end] === revised[revised.length - 1 - end]) end++;
  return <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{revised.slice(0, start)}<mark>{revised.slice(start, end ? -end : undefined)}</mark>{end ? revised.slice(-end) : ''}</span>;
}
export default function TemplateReviewsPage({ onBack }) {
  const [data, setData] = useState(null), [state, setState] = useState(''), [cursor, setCursor] = useState('');
  const [refresh, setRefresh] = useState(0), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [selected, setSelected] = useState(null), [context, setContext] = useState('');
  const [busy, setBusy] = useState(false);
  const draft = selected?.draft || '';
  const seq = useRef(0), mutation = useRef(null);
  useEffect(() => () => mutation.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController(), id = ++seq.current;
    setLoading(true); setError(''); setSelected(null); setData(null);
    axios.get(BASE, { params: { ...(state ? { state } : {}), ...(cursor ? { before: cursor } : {}) }, withCredentials: true, timeout: 15000, signal: controller.signal })
      .then(r => { if (id === seq.current && !controller.signal.aborted) setData(r.data); })
      .catch(e => { if (id === seq.current && !controller.signal.aborted) setError(e.response?.data?.message || 'Reviews could not be loaded. Please retry.'); })
      .finally(() => { if (id === seq.current && !controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [state, cursor, refresh]);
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
  const ready = data?.configured && data?.control?.enabled && data?.control?.baselineDone;
  return <Box sx={{ p: { xs: 2, md: 3 } }}>
    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
      <Stack direction="row" alignItems="center" gap={2}>
        {onBack && <Button disabled={busy} onClick={onBack}>Back to templates</Button>}
        <Typography variant="h5">Template Reviews</Typography>
      </Stack>
      <Button disabled={loading || busy} onClick={() => setRefresh(x => x + 1)}>Refresh</Button>
    </Stack>
    <Typography variant="body2" mb={2}>WABA 1864617791448512 · Automatic submission after eligibility checks · Two submissions maximum</Typography>
    {error && <Alert severity="error" sx={{ mb: 2 }}>{error}<Button onClick={() => setRefresh(x => x + 1)} disabled={busy}>Refresh</Button></Alert>}
    {data && !data.configured && <Alert severity="info" sx={{ mb: 2 }}>Monitoring is not enabled in deployment configuration. No drafts or templates are being created.</Alert>}
    {data && !data.submissionVerified && <Alert severity="warning" sx={{ mb: 2 }}>Submission is locked until the TrustSignal creation contract is verified. Reviews can still be prepared when monitoring is enabled.</Alert>}
    {data?.control?.error && <Alert severity="warning" sx={{ mb: 2 }}>{data.control.error}</Alert>}
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={2} alignItems="center">
      <TextField select size="small" label="Review status" value={state} disabled={busy} sx={{ minWidth: 220 }} onChange={e => { setState(e.target.value); setCursor(''); }}>
        <MenuItem value="">All statuses</MenuItem>
        {['watching','needs_context','draft_queued','generating','review','submit_queued','submitting','submission_unknown','pending','cooldown','active','flagged','dismissed'].map(s => <MenuItem key={s} value={s}>{label(s)}</MenuItem>)}
      </TextField>
      <Button disabled={!data?.configured || busy || loading} onClick={() => act('/monitor', { enabled: !data.control?.enabled })}>{data?.control?.enabled ? 'Pause monitoring' : data?.control ? 'Resume monitoring' : 'Start monitoring existing templates'}</Button>
      {data?.control && <Typography variant="caption">{data.control.baselineDone ? 'Initial list captured' : 'Initial list capture pending'} · Last check: {data.control.lastPollAt ? new Date(data.control.lastPollAt).toLocaleString() : 'Not run yet'}</Typography>}
    </Stack>
    <Paper variant="outlined" sx={{ overflowX: 'auto' }}><Table size="small" aria-label="Template review queue">
      <TableHead><TableRow>{['Template','Category / status','Review','Attempts','Next review','Action'].map(h => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>
        {loading ? <TableRow><TableCell colSpan={6}>Loading reviews…</TableCell></TableRow> : !data?.items?.length ? <TableRow><TableCell colSpan={6}>{error ? 'Results unavailable' : 'No templates match this view.'}</TableCell></TableRow> : data.items.map(item => <TableRow key={item._id}>
          <TableCell>{item.original.name}<Typography variant="caption" display="block">{item.original.language}</Typography></TableCell>
          <TableCell>{item.lastCategory} / {item.lastStatus}</TableCell>
          <TableCell><Chip size="small" label={label(item.state)} color={item.state === 'flagged' ? 'warning' : item.state === 'review' ? 'info' : 'default'} /></TableCell>
          <TableCell>{item.attempts.length} / 2</TableCell><TableCell>{item.state === 'cooldown' && item.dueAt ? new Date(item.dueAt).toLocaleString() : '—'}</TableCell>
          <TableCell><Button disabled={busy} onClick={() => open(item)}>View review</Button></TableCell>
        </TableRow>)}
      </TableBody>
    </Table></Paper>
    <Stack direction="row" justifyContent="flex-end" mt={1} gap={1}><Button disabled={!cursor || loading || busy} onClick={() => setCursor('')}>First page</Button><Button disabled={!data?.next || loading || busy} onClick={() => setCursor(data.next)}>Next</Button></Stack>
    <Dialog open={Boolean(selected)} onClose={() => !busy && setSelected(null)} fullWidth maxWidth="md">
      <DialogTitle>{selected?.original?.name} — {label(selected?.state)}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {selected?.reason && <Alert severity={selected.state === 'flagged' ? 'warning' : 'info'} sx={{ mb: 2 }}>{selected.reason}</Alert>}
        {selected && <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <Box><Typography fontWeight={600}>Original body</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{body(selected)}</Typography></Box>
            <Box><Typography fontWeight={600}>Revised body · changes highlighted</Typography><ChangedText original={body(selected)} revised={draft} /></Box>
          </Box>
          <Typography variant="caption" display="block" mt={2}>Header, footer, buttons and variables remain unchanged. Meta decides approval and category.</Typography>
          <details><summary>All original components</summary><Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{JSON.stringify(selected.original.components, null, 2)}</Box></details>
          {selected.state === 'needs_context' && <>
            <TextField fullWidth multiline minRows={2} label="Actual service context" helperText="Describe the customer action or transaction triggering this message. Do not enter customer personal information." value={context} onChange={e => setContext(e.target.value)} inputProps={{ maxLength: 2000 }} disabled={busy} sx={{ mt: 2 }} />
            <Button disabled={!ready || busy || context.trim().length < 20} onClick={() => act(`/${selected._id}/draft`, { version: selected.version, context })}>Save context &amp; start automation</Button>
          </>}
          <Typography variant="body2" mt={2}>Eligible revisions are submitted automatically. No approval is needed.</Typography>
          {selected.attempts.map(a => <Paper key={a.number} variant="outlined" sx={{ p: 1, mt: 2 }}><Typography variant="subtitle2">Attempt {a.number}: {a.outcome}</Typography><Typography variant="caption">{a.name} · {new Date(a.queuedAt || a.approvedAt).toLocaleString()}{a.automatic ? ' · Automatic' : ''}</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.body}</Typography></Paper>)}
          {selected.state === 'flagged' && <Typography mt={2}>Review this use case in WhatsApp Manager → Business Support → Template Category Updates. There are no further automatic submissions.</Typography>}
        </>}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={() => setSelected(null)}>Close</Button>
        {selected && ['needs_context','review','flagged','cooldown'].includes(selected.state) && <Button disabled={!ready || busy} onClick={() => act(`/${selected._id}/dismiss`, { version: selected.version })}>Dismiss</Button>}
      </DialogActions>
    </Dialog>
  </Box>;
}
