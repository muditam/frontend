import React from 'react';
import { Alert, Box, Typography, Button } from '@mui/material';
export default function CallAutofillStatus({ provenance, saveError, onConfirm }) {
  const fields = Object.values(provenance || {}).filter(field => field.source === 'ai');
  const uncertain = fields.filter(field => field.reviewStatus === 'needs_check').length;
  return <Box sx={{ mb: 2 }}>
    {saveError && <Alert severity="error">{saveError}</Alert>}
    {fields.length > 0 && <Alert severity={uncertain ? 'warning' : 'info'}>
      {fields.length} {fields.length === 1 ? 'field was' : 'fields were'} filled and saved from call answers. You can edit them.
      {uncertain > 0 && <span> {uncertain} need checking against the call.</span>}
      <details><summary>View call evidence</summary>{fields.map((field, index) => <Box key={index} sx={{ mt: 1 }}>
        <Typography variant="body2">{field.label || 'Call answer'} · {new Date(field.callStartedAt).toLocaleString()}</Typography>
        {field.reviewStatus === 'needs_check' && <Typography variant="body2">Needs check{field.warnings?.includes('approximate_spoken_value') ? ' · patient gave an approximate reading' : ''}{typeof field.confidence === 'number' ? ` · ${Math.round(field.confidence * 100)}% recognition confidence` : field.warnings?.includes('confidence_unavailable') ? ' · recognition confidence unavailable' : ''}</Typography>}
        {(field.evidence || []).map((e, i) => <Typography key={i} variant="caption" component="p">{e.lineId}: {e.quote}</Typography>)}
        {onConfirm && <Button size="small" onClick={() => onConfirm(field)}>Mark checked</Button>}
      </Box>)}</details>
    </Alert>}
  </Box>;
}
