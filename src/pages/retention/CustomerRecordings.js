import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import GraphicEqIcon from '@mui/icons-material/GraphicEq';
import CloseIcon from '@mui/icons-material/Close';

const base = (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, '');
const path = `${base}/api/zoom/calls/customer-recordings`;
const dateLabel = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : 'Date unavailable';

export default function CustomerRecordings({ lead }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(null);
  const [audioError, setAudioError] = useState('');
  const phone = String(lead?.contactNumber || '');

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setResult(null);
    setError('');
    setPlaying(null);
    setAudioError('');
    axios.get(path, { params: { phone, page }, withCredentials: true, signal: controller.signal, timeout: 15000 })
      .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.response?.data?.message || 'Could not load recordings. Please retry.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [open, phone, page, retry]);

  const close = () => { setOpen(false); setPlaying(null); setResult(null); };
  return <>
    <Tooltip title="Recordings">
      <IconButton aria-label="Customer recordings" size="small"
        onClick={() => { setPage(1); setResult(null); setLoading(true); setOpen(true); }}
        sx={{ border: '1px solid #D1DDEB', bgcolor: '#fff', color: '#6D28D9' }}>
        <GraphicEqIcon fontSize="small" />
      </IconButton>
    </Tooltip>
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="customer-recordings-title">
      <DialogTitle id="customer-recordings-title" sx={{ pr: 6 }}>
        Zoom recordings
        <Typography variant="body2" color="text.secondary">{lead?.name} · {phone}</Typography>
        <IconButton aria-label="Close recordings" onClick={close} sx={{ position: 'absolute', right: 12, top: 12 }}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {loading ? <Box role="status" sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /><Typography>Loading recordings…</Typography></Box> :
          error ? <Alert severity="error" action={<Button onClick={() => setRetry(n => n + 1)}>Retry</Button>}>{error}</Alert> :
            !result?.items?.length ? <Typography color="text.secondary" sx={{ py: 3 }}>No Zoom recordings are available for this customer in your accessible call history.</Typography> :
              <Stack spacing={2}>{result.items.map(call => <Box key={call._id} sx={{ border: '1px solid #E2E8F0', borderRadius: 2, p: 2 }}>
                <Typography fontWeight={600}>{dateLabel(call.startTime)} IST</Typography>
                <Typography variant="body2" color="text.secondary">{call.direction === 'inbound' ? 'Incoming call' : call.direction === 'outbound' ? 'Outgoing call' : 'Call'} · {Math.floor((call.duration || 0) / 60)}m {(call.duration || 0) % 60}s</Typography>
                {playing === call._id ? <>
                  <audio key={call._id} aria-label={`Call recording ${dateLabel(call.startTime)}`} controls autoPlay preload="none" style={{ width: '100%', marginTop: 12 }}
                    src={`${path}/${encodeURIComponent(call._id)}/audio`} onError={() => setAudioError('Recording could not be played. It may still be processing or temporarily unavailable.')} />
                  {audioError && <Alert severity="warning" action={<Button onClick={() => { setPlaying(null); setAudioError(''); }}>Retry</Button>}>{audioError}</Alert>}
                </> : <Button startIcon={<GraphicEqIcon />} onClick={() => { setAudioError(''); setPlaying(call._id); }} sx={{ mt: 1 }}>Play recording</Button>}
              </Box>)}</Stack>}
      </DialogContent>
      <DialogActions>
        <Button disabled={loading || page === 1} onClick={() => setPage(n => n - 1)}>Previous</Button>
        <Typography variant="body2">Page {page}</Typography>
        <Button disabled={loading || !result?.hasMore} onClick={() => setPage(n => n + 1)}>Next</Button>
        <Button onClick={close}>Close</Button>
      </DialogActions>
    </Dialog>
  </>;
}
