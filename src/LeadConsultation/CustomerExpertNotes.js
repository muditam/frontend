import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Alert, Box, Button, CircularProgress, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import StickyNote2Icon from '@mui/icons-material/StickyNote2';
import CloseIcon from '@mui/icons-material/Close';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';

const api = axios.create({ baseURL: (process.env.REACT_APP_API_BASE_URL || '').replace(/\/+$/, ''), withCredentials: true, timeout: 12000 });
const dateFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const buttonSx = { textTransform: 'none', borderRadius: 2, fontWeight: 600 };

function NoteEntry({ note }) {
  const [expanded, setExpanded] = useState(false);
  return <Box sx={{ py: 1.25, '& + &': { borderTop: '1px solid #e7edf5' } }}>
    <Stack direction="row" justifyContent="space-between" sx={{ gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
      <Typography variant="caption" fontWeight={700} sx={{ color: '#344963', overflowWrap: 'anywhere' }}>{note.recordedBy || 'Expert'}</Typography>
      <Typography variant="caption" color="text.secondary">{dateFormat.format(new Date(note.createdAt))} IST</Typography>
    </Stack>
    <Typography variant="body2" sx={{ color: '#334155', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...(!expanded && { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }) }}>{note.text}</Typography>
    {(note.text.length > 120 || note.text.split('\n').length > 3) && <Button size="small" onClick={() => setExpanded(value => !value)} sx={{ ...buttonSx, minWidth: 0, px: 0, py: 0.25 }}>{expanded ? 'Read less' : 'Read more'}</Button>}
  </Box>;
}

export default function CustomerExpertNotes({ customerId, open, onClose }) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [revision, setRevision] = useState(0);
  const [cursors, setCursors] = useState([null]);
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ items: [], nextCursor: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const requestId = useRef(null);
  const saveController = useRef(null);
  const saveLock = useRef(false);
  const cursor = cursors[page];
  useEffect(() => () => saveController.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true); setLoadError('');
    api.get(`/api/customers/${customerId}/expert-notes`, { params: cursor ? { before: cursor } : {}, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error.response?.data?.message || 'Could not load notes. Please retry.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [customerId, cursor, revision, open]);

  const save = async () => {
    if (saveLock.current || !draft.trim()) return;
    saveLock.current = true;
    setSaving(true); setAttempted(true); setSaveError(''); setSaved(false);
    if (!requestId.current) requestId.current = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    const controller = new AbortController(); saveController.current = controller;
    try {
      await api.post(`/api/customers/${customerId}/expert-notes`, { text: draft, requestId: requestId.current }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setDraft(''); requestId.current = null; setAttempted(false); setSaved(true);
      setPage(0); setCursors([null]); setRevision(value => value + 1);
    } catch (error) {
      if (!controller.signal.aborted) setSaveError(error.response?.data?.message || 'Could not confirm the save. Retry to check the same note.');
    } finally {
      saveLock.current = false;
      if (!controller.signal.aborted) setSaving(false);
    }
  };

  return <Box sx={{ display: open ? 'block' : 'none', mb: 2, border: '1px solid #dce5ef', borderRadius: 2.5, overflow: 'hidden', bgcolor: '#fff' }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1, bgcolor: '#f6f8fc', '@media (min-width: 821px) and (max-width: 1199px)': { px: 1, '& .MuiStack-root': { gap: 0.5 }, '& .MuiStack-root > *': { ml: '0 !important' } } }}>
      <Stack direction="row" spacing={1} alignItems="center"><StickyNote2Icon sx={{ fontSize: 20, color: '#526783' }} /><Typography variant="subtitle2" fontWeight={700} color="#172b4d">Expert Notes</Typography></Stack>
      <Tooltip title="Close expert notes"><IconButton size="small" aria-label="Close expert notes" onClick={onClose}><CloseIcon fontSize="small" /></IconButton></Tooltip>
    </Stack>
      <Box id="customer-expert-notes-content" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, p: 2, '@media (min-width: 821px) and (max-width: 1199px)': { gap: 1, p: 1 } }}>
        <Box sx={{ minWidth: 0 }}>
          <TextField label="Add an expert note" placeholder="Key observations, advice or next steps…" fullWidth multiline minRows={2} maxRows={6} size="small" value={draft} disabled={attempted} inputProps={{ maxLength: 2000 }} onChange={event => { setDraft(event.target.value); setSaved(false); }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1, gap: 1 }}>
            <Typography variant="caption" color={saved ? 'success.main' : 'text.secondary'} role="status">{saved ? 'Note saved' : `${draft.length}/2,000`}</Typography>
            <Button size="small" variant="contained" disabled={saving || !draft.trim()} onClick={save} startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SaveOutlinedIcon />} sx={{ ...buttonSx, bgcolor: '#172b4d', boxShadow: 'none', '&:hover': { bgcolor: '#233e65', boxShadow: 'none' } }}>{saving ? 'Saving…' : saveError ? 'Retry save' : 'Save note'}</Button>
          </Stack>
          {saveError && <Alert severity="error" sx={{ mt: 1 }}>{saveError}</Alert>}
        </Box>
        <Box sx={{ minWidth: 0, borderTop: '1px solid #e7edf5', pt: 1.5 }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary">{page === 0 ? 'RECENT NOTES' : 'EARLIER NOTES'}</Typography>
          {loading ? <Box role="status" sx={{ py: 2, textAlign: 'center' }}><CircularProgress size={20} aria-label="Loading expert notes" /></Box> : loadError ? <Alert severity="error" sx={{ mt: 1 }} action={<Button size="small" onClick={() => setRevision(value => value + 1)}>Retry</Button>}>{loadError}</Alert> : result.items.length ? result.items.map(note => <NoteEntry key={note._id} note={note} />) : <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No expert notes yet.</Typography>}
          {(page > 0 || result.nextCursor) && <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 0.5 }}>
            <Typography variant="caption" color="text.secondary">Page {page + 1}</Typography>
            <Stack direction="row" spacing={1}>
              <Button size="small" sx={buttonSx} disabled={loading || page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button>
              <Button size="small" sx={buttonSx} disabled={loading || Boolean(loadError) || !result.nextCursor} onClick={() => { setCursors(values => [...values.slice(0, page + 1), result.nextCursor]); setPage(value => value + 1); }}>Next</Button>
            </Stack>
          </Stack>}
        </Box>
      </Box>
  </Box>;
}
