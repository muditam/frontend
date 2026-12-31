import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Alert, Badge, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Chip, FormControlLabel, IconButton, MenuItem, Radio, RadioGroup, Stack, TextField, Tooltip, Typography } from '@mui/material';
import HistoryIcon from '@mui/icons-material/History';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import CallOutlinedIcon from '@mui/icons-material/CallOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';

const methodIcons = { WhatsApp: WhatsAppIcon, Call: CallOutlinedIcon, Both: ForumOutlinedIcon };
const buttonStyle = { textTransform: 'none', fontWeight: 600, borderRadius: 2, boxShadow: 'none' };
const primaryStyle = { ...buttonStyle, bgcolor: '#172b4d', '&:hover': { bgcolor: '#233e65', boxShadow: 'none' } };
const dialogStyle = { borderRadius: 3, backgroundImage: 'none' };

const api = axios.create({ baseURL: (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, ''), withCredentials: true, timeout: 12000 });
const dispositions = ['CNP', 'Followup Done', 'Order Placed', 'Call Back Later', 'Busy', 'Switch Off', 'Drop On Intro'];
const formatTime = value => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value));

export default function CustomerReachoutControls({ customerId }) {
  const [addOpen, setAddOpen] = useState(false);
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [requestId, setRequestId] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [cursors, setCursors] = useState([null]);
  const [result, setResult] = useState({ items: [], nextCursor: null });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [logCount, setLogCount] = useState(null);
  const [countError, setCountError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLogCount(null); setCountError(false);
    api.get(`/api/customers/${customerId}/reachout-logs`, { params: { countOnly: true }, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!Number.isInteger(data.total) || data.total < 0) throw new Error('Invalid count');
        setLogCount(data.total);
      })
      .catch(() => { if (!controller.signal.aborted) setCountError(true); });
    return () => controller.abort();
  }, [customerId, revision]);
  const saveLock = useRef(false);
  const saveController = useRef(null);
  useEffect(() => () => saveController.current?.abort(), []);
  const cursor = cursors[page];
  useEffect(() => {
    if (!historyOpen) return;
    const controller = new AbortController();
    setLoading(true); setLoadError(''); setResult({ items: [], nextCursor: null });
    api.get(`/api/customers/${customerId}/reachout-logs`, { params: cursor ? { before: cursor } : {}, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error.response?.data?.message || 'Could not load reachout logs. Please retry.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [customerId, cursor, historyOpen, revision]);

  const save = async () => {
    if (!method || !status || saveLock.current) return;
    saveLock.current = true; setSaving(true); setAttempted(true); setSaveError('');
    const controller = new AbortController(); saveController.current = controller;
    try {
      await api.post(`/api/customers/${customerId}/reachout-log`, { method, status, requestId }, { signal: controller.signal });
      if (!controller.signal.aborted) { setAddOpen(false); setRevision(value => value + 1); }
    } catch (error) {
      if (!controller.signal.aborted) setSaveError(error.response?.data?.message || 'Could not confirm the save. Retry to check the same log.');
    } finally {
      saveLock.current = false;
      if (!controller.signal.aborted) setSaving(false);
    }
  };

  return <>
    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ ml: 2, flexShrink: 0 }}>
      <Button size="small" variant="contained" startIcon={<AddIcon />} sx={{ ...primaryStyle, height: 40, px: 1.75 }} onClick={() => {
        setMethod(''); setStatus(''); setSaveError(''); setAttempted(false);
        setRequestId(window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);
        setAddOpen(true);
      }}>Add Log</Button>
      <Tooltip title={countError ? 'Count unavailable. Open history to retry.' : 'View reachout logs'}><IconButton aria-label={logCount === null ? 'View reachout logs' : `View ${logCount} reachout logs`} sx={{ width: 40, height: 40, border: '1px solid #dbe3ee', borderRadius: 2, color: '#526783', bgcolor: '#f7f9fc', '&:hover': { bgcolor: '#eaf0f7' } }} onClick={() => {
        setPage(0); setCursors([null]); setHistoryOpen(true);
        if (countError) setRevision(value => value + 1);
      }}><Badge badgeContent={logCount === null ? (countError ? '?' : '…') : logCount} showZero max={999} color="primary" sx={{ '& .MuiBadge-badge': { fontSize: 10, minWidth: 17, height: 17, px: 0.5, border: '2px solid #fff' } }}><HistoryIcon fontSize="small" /></Badge></IconButton></Tooltip>
    </Stack>
    <Dialog open={addOpen} onClose={() => { if (!saving) setAddOpen(false); }} fullWidth maxWidth="xs" PaperProps={{ sx: dialogStyle }} aria-labelledby="reachout-add-title">
      <DialogTitle id="reachout-add-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700, color: '#172b4d', pb: 1 }}>
        Add reachout log
        <IconButton aria-label="Close add log" disabled={saving} onClick={() => setAddOpen(false)} size="small"><CloseIcon fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: '12px !important', pb: 3 }}>
        {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
        <Typography variant="subtitle2" id="customer-reachout-method" sx={{ color: '#526783', mb: 1 }}>Contact method</Typography>
        <RadioGroup row aria-labelledby="customer-reachout-method" value={method} onChange={event => setMethod(event.target.value)} sx={{ gap: 1, flexWrap: 'wrap', mb: 3 }}>
          {['WhatsApp', 'Call', 'Both'].map(value => {
            const MethodIcon = methodIcons[value];
            const selected = method === value;
            return <FormControlLabel key={value} value={value} disabled={attempted} control={<Radio size="small" sx={{ p: 0.5, mr: 0.5 }} />} label={<Stack direction="row" alignItems="center" spacing={0.5}><MethodIcon sx={{ fontSize: 17 }} /><Typography variant="body2" fontWeight={selected ? 600 : 400}>{value}</Typography></Stack>} sx={{ m: 0, px: 1, py: 1, flexGrow: 1, border: '1px solid', borderColor: selected ? '#1976d2' : '#dbe3ee', borderRadius: 2, bgcolor: selected ? '#eff6ff' : '#fff', color: selected ? '#1565c0' : '#526783' }} />;
          })}
        </RadioGroup>
        <TextField select fullWidth size="small" label="Disposition" value={status} disabled={attempted} onChange={event => setStatus(event.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}>
          {dispositions.map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </TextField>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid #e8edf4', bgcolor: '#f8fafc', gap: 1 }}>
        <Button sx={buttonStyle} disabled={saving} onClick={() => setAddOpen(false)}>Cancel</Button>
        <Button variant="contained" sx={{ ...primaryStyle, px: 2.5 }} startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined} disabled={saving || !method || !status} onClick={save}>{saving ? 'Saving…' : saveError ? 'Retry' : 'Save log'}</Button>
      </DialogActions>
    </Dialog>
    <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: dialogStyle }} aria-labelledby="reachout-history-title">
      <DialogTitle id="reachout-history-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#172b4d' }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <HistoryIcon sx={{ color: '#526783' }} />
          <Typography component="span" variant="h6" fontWeight={700}>Reachout history</Typography>
          <Chip label="IST" size="small" sx={{ height: 22, bgcolor: '#edf2f8', color: '#526783', fontSize: 11 }} />
        </Stack>
        <IconButton aria-label="Close reachout history" onClick={() => setHistoryOpen(false)} size="small"><CloseIcon fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ bgcolor: '#f8fafc', px: { xs: 2, sm: 3 }, py: 2 }}>
        {loading ? <Stack role="status" alignItems="center" spacing={1.5} sx={{ py: 5 }}><CircularProgress size={26} /><Typography variant="body2" color="text.secondary">Loading reachout history…</Typography></Stack> : loadError ? <Alert severity="error" action={<Button onClick={() => setRevision(value => value + 1)}>Retry</Button>}>{loadError}</Alert> : result.items.length ? <Stack spacing={1.5}>{result.items.map(log => {
          const MethodIcon = methodIcons[log.method] || HistoryIcon;
          return <Box key={log._id} sx={{ display: 'flex', gap: 1.5, p: 2, border: '1px solid #e3eaf2', borderRadius: 2.5, bgcolor: '#fff' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 2, bgcolor: log.method === 'WhatsApp' ? '#eaf7f0' : '#edf3fc', color: log.method === 'WhatsApp' ? '#26734d' : '#40669a' }}><MethodIcon fontSize="small" /></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" sx={{ flexWrap: 'wrap', gap: 1, mb: 0.75 }}>
                <Typography variant="body2" fontWeight={700} color="#172b4d">{log.method}</Typography>
                <Chip size="small" label={log.status} sx={{ height: 24, fontSize: 12, bgcolor: log.status === 'Order Placed' || log.status === 'Followup Done' ? '#eaf7f0' : '#f0f3f8', color: '#344963', fontWeight: 500 }} />
              </Stack>
              <Typography variant="body2" color="text.secondary">{formatTime(log.timestamp)}</Typography>
              {log.recordedBy && <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: '#718096', overflowWrap: 'anywhere' }}>Logged by {log.recordedBy}</Typography>}
            </Box>
          </Box>;
        })}</Stack> : <Stack alignItems="center" spacing={1} sx={{ py: 5 }}><HistoryIcon sx={{ fontSize: 40, color: '#a1b0c4' }} /><Typography fontWeight={600} color="#344963">No reachout logs yet</Typography><Typography variant="body2" color="text.secondary">Saved calls and WhatsApp reachouts will appear here.</Typography></Stack>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5, justifyContent: 'space-between' }}>
        <Typography variant="body2" color="text.secondary">Page {page + 1}</Typography>
        <Stack direction="row" spacing={1}>
          <Button sx={buttonStyle} disabled={loading || page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button>
          <Button variant="outlined" sx={buttonStyle} disabled={loading || Boolean(loadError) || !result.nextCursor} onClick={() => { setCursors(values => [...values.slice(0, page + 1), result.nextCursor]); setPage(value => value + 1); }}>Next</Button>
        </Stack>
      </DialogActions>
    </Dialog>
  </>;
}
