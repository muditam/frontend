import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
 Box,
 Typography,
 Paper,
 IconButton,
 TextField,
 MenuItem,
 Grid,
 Button,
 Chip,
 Divider,
 Tooltip,
 InputAdornment,
 FormControl,
 InputLabel,
 Select,
 Dialog,
 DialogTitle,
 DialogContent,
 CircularProgress,
} from "@mui/material";
import Delete from "@mui/icons-material/Delete";
import AddCircleOutline from "@mui/icons-material/AddCircleOutline";
import LockOutlined from "@mui/icons-material/LockOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import axios from "axios";
import PatientAnalysisPanel from "../../LeadConsultation/PatientAnalysisPanel";

const writtenAt = (followup) =>
  Date.parse(followup.autofill?.callStartedAt) || parseInt(String(followup._id || "").slice(0, 8), 16) * 1000 || 0;

const pillInputSx = {
 "& .MuiOutlinedInput-root": {
   borderRadius: 12,
   height: 40,
   backgroundColor: "rgba(255,255,255,0.92)",
   "& .MuiOutlinedInput-input": {
     py: 0.5,
   },
   "& .MuiOutlinedInput-notchedOutline": { borderColor: "#D4DFEC" },
   "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#B9C9DC" },
   "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#8EA9C7" },
   "&.Mui-disabled .MuiOutlinedInput-notchedOutline": { borderColor: "#D4DFEC" },
   "&.Mui-disabled": { bgcolor: "#F9FAFB" },
 },
 "& .MuiInputLabel-root": { color: "#5B6B7F", fontWeight: 500 },
};


// Always-green outline (when enabled) for specific fields
const alwaysFocusedCapsuleSx = {
 ...pillInputSx,
 // Force green outline when not disabled, regardless of focus state
 "& .MuiOutlinedInput-root:not(.Mui-disabled) .MuiOutlinedInput-notchedOutline": {
   borderColor: "#E6E8EC",
 },
 "& .MuiOutlinedInput-root:not(.Mui-disabled):hover .MuiOutlinedInput-notchedOutline": {
   borderColor: "#256528",
 },
};


// Capsule style for FormControl + Select (like your reference)
const pillSelectSx = {
 minWidth: 150,
 "& .MuiOutlinedInput-root": {
   borderRadius: 12,
   backgroundColor: "rgba(255,255,255,0.92)",
   "& .MuiOutlinedInput-notchedOutline": { borderColor: "#D4DFEC" },
   "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#B9C9DC" },
   "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#8EA9C7" },
   "&.Mui-disabled .MuiOutlinedInput-notchedOutline": { borderColor: "#D4DFEC" },
   "&.Mui-disabled": { backgroundColor: "#F9FAFB" },
 },
};


const RetentionFollowUp = ({ contactNumber, leadId }) => {
 const API_BASE = (
   process.env.REACT_APP_API_BASE_URL ||
   "https://muditamleads-14f32a10d7f7.herokuapp.com"
 ).replace(/\/+$/, "");
 const createEmptyFollowup = () => ({
   key: Date.now() + Math.random(),
   date: "",
   takingSupplements: "",
   sendingGlucometerPhotos: "",
   currentSugar: { fasting: "", pp: "" },
   hba1cTestDone: "",
   hba1cValue: "",
   drop: "",
   note: "",
   reports: [],
 });


 const [followups, setFollowups] = useState([createEmptyFollowup()]);
 const [saving, setSaving] = useState(false);
 const [saveFailed, setSaveFailed] = useState(false);
 const [uploadingIndex, setUploadingIndex] = useState(null);
 const [reportViewer, setReportViewer] = useState(null);
 const [expandedNotes, setExpandedNotes] = useState({});
 const [notesWithMore, setNotesWithMore] = useState({});
 const noteInputRefs = useRef({});
 // Preserve AI-generated entries that arrived after this page loaded.
 const knownAutofillIds = useRef([]);

 useLayoutEffect(() => {
   const measured = {};
   for (const followup of followups) {
     const input = noteInputRefs.current[followup.key];
     if (!input) continue;
     const lineHeight = Number.parseFloat(window.getComputedStyle(input).lineHeight) || 24;
     measured[followup.key] = String(followup.note || "").includes("\n") || input.scrollHeight > lineHeight + 2;
   }
   setNotesWithMore((current) => {
     const currentKeys = Object.keys(current);
     const measuredKeys = Object.keys(measured);
     return currentKeys.length === measuredKeys.length &&
       measuredKeys.every((key) => measured[key] === current[key])
       ? current
       : measured;
   });
 }, [followups]);


 const saveToDB = async (newFollowups) => {
   try {
     setSaving(true);
     const cleanFollowups = newFollowups.map(({ key, ...rest }) => rest);
     await axios.post(`${API_BASE}/api/details/save-followups`,
       { contactNumber, followUps: cleanFollowups, knownAutofillIds: knownAutofillIds.current }, { withCredentials: true });
     setSaveFailed(false);
     return true;
   } catch (err) {
     setSaveFailed(true);
     console.error("Error saving followups", err);
     return false;
   } finally {
     setSaving(false);
   }
 };

 const handleReportUpload = async (index, file) => {
   if (!file || !contactNumber || uploadingIndex !== null) return;
   const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
   if (!allowedTypes.has(file.type) || file.size > 15 * 1024 * 1024) {
     window.alert("Choose a PDF or image report up to 15 MB.");
     return;
   }
   setUploadingIndex(index);
   try {
     const prefix = `retention-followups/${String(contactNumber).replace(/[^0-9a-zA-Z_-]/g, "_")}`;
     const { data } = await axios.post(`${API_BASE}/api/upload-report-to-wasabi/url`, {
       fileName: file.name,
       contentType: file.type,
       prefix,
     }, { withCredentials: true });
     await axios.put(data.uploadUrl, file, {
       headers: { "Content-Type": data.contentType || file.type, "x-amz-acl": "public-read" },
       withCredentials: false,
     });
     if (!data?.url) throw new Error("Wasabi did not return the report URL.");
     const updated = followups.map((item, itemIndex) => itemIndex === index
       ? { ...item, reports: [...(Array.isArray(item.reports) ? item.reports : []), {
           url: data.url, key: data.key || "", name: file.name, uploadedAt: new Date().toISOString(),
         }] }
       : item);
     setFollowups(updated);
     if (!(await saveToDB(updated))) throw new Error("The report uploaded, but its record could not be saved. Retry saving the follow-up.");
   } catch (err) {
     console.error("Retention follow-up report upload failed", err);
     window.alert(err?.response?.data?.message || err?.message || "Report upload failed.");
   } finally {
     setUploadingIndex(null);
   }
 };


 const handleChange = (index, field, value) => {
   const updated = [...followups];
   if (field === "fasting" || field === "pp") {
     updated[index].currentSugar[field] = value;
   } else {
     updated[index][field] = value;
   }
   setFollowups(updated);
   saveToDB(updated);
 };


 const addFollowup = () => {
   const newFollowups = [createEmptyFollowup(), ...followups];
   setFollowups(newFollowups);
   saveToDB(newFollowups);
 };


 const removeFollowup = (index) => {
   const updated = followups.filter((_, i) => i !== index);
   setFollowups(updated);
   saveToDB(updated);
 };


 useEffect(() => {
   if (!contactNumber) return;
   setSaveFailed(false);
   const fetchFollowups = async () => {
     try {
       const { data } = await axios.get(
         `${API_BASE}/api/details/get-details/${contactNumber}`
       );
       const followUps = data?.followUps || [];
       knownAutofillIds.current = followUps.map((f) => f?.autofill?.transcriptId).filter(Boolean);
       setFollowups(
         followUps.length
           ? followUps
               .map((f) => ({ ...f, currentSugar: f.currentSugar || { fasting: "", pp: "" }, key: Date.now() + Math.random() }))
               .reverse()
               .sort((a, b) => writtenAt(b) - writtenAt(a))
           : [createEmptyFollowup()]
       );
     } catch (err) {
       console.error("Failed to fetch followups", err);
     }
   };
   fetchFollowups();
 }, [contactNumber]);


 return (
   <Box
     sx={{
       p: 3.2,
       mt: 3,
       mb: 3,
       background: "linear-gradient(165deg, #F9FBFF 0%, #EFF4FA 100%)",
       borderRadius: 3.5,
       border: "1px solid #D4DFEC",
       boxShadow: "0 18px 34px rgba(15,23,42,0.12)",
     }}
   >
     <Box
       sx={{
         display: "flex",
         alignItems: "center",
         gap: 1,
         mb: 2,
         flexWrap: "wrap",
         justifyContent: "space-between",
       }}
     >
       <Typography variant="h6" sx={{ fontWeight: 800, color: "#0F172A" }}>
         Retention Follow-up
       </Typography>


       <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
         {leadId && (
           <PatientAnalysisPanel
             customerId={leadId}
             patientId={`lead:${leadId}`}
             inline
           />
         )}
         <Chip
           size="small"
           variant="outlined"
           label={saving ? "Saving…" : saveFailed ? "Not saved" : "Saved"}
           sx={{ borderColor: saveFailed ? "#DC2626" : saving ? "#F59E0B" : "#E5E7EB", color: saveFailed ? "#DC2626" : saving ? "#B45309" : "#6B7280" }}
         />
         {saveFailed && (
           <Button size="small" onClick={() => saveToDB(followups)} disabled={saving || uploadingIndex !== null}>
             Retry save
           </Button>
         )}
         <Button
           variant="contained"
           onClick={addFollowup}
           startIcon={<AddCircleOutline />}
           sx={{
             textTransform: "none",
             fontWeight: 700,
             borderRadius: 999,
             px: 2,
             background: "linear-gradient(135deg, #0F172A 0%, #334155 100%)",
             boxShadow: "0 12px 22px rgba(15,23,42,0.24)",
             "&:hover": { background: "linear-gradient(135deg, #0B1324 0%, #22314D 100%)" },
           }}
         >
           Add Followup
         </Button>
       </Box>
     </Box>


     {followups.map((fup, index) => {
       const followupNumber = followups.length - index;
       const isAi = fup.autofill?.source === "ai";
       const isLatest = isAi || index === followups.findIndex((f) => f.autofill?.source !== "ai"); // newest at top is editable
       const isOldest = followupNumber === 1; // Followup-1 at the bottom (oldest)
       const disabled = !isLatest;


       return (
         <Paper
           key={fup.key}
           elevation={0}
           sx={{
             p: 2.4,
             mb: 2,
             borderRadius: 3,
             background: isLatest
               ? "linear-gradient(165deg, #FFFFFF 0%, #F7FBFF 100%)"
               : "linear-gradient(165deg, #FFFFFF 0%, #FBFDFF 100%)",
             border: isLatest ? "1px solid #C4D6EA" : "1px solid #D9E3EE",
             boxShadow: isLatest
               ? "0 14px 26px rgba(15,23,42,0.14)"
               : "0 8px 16px rgba(15,23,42,0.08)",
           }}
         >
           {/* Card header */}
           <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
             <Box
               sx={{
                 px: 1.25,
                 py: 0.5,
                 borderRadius: 999,
                 bgcolor: "#EDF3FA",
                 color: "#0F172A",
                 fontWeight: 800,
                 fontSize: "0.85rem",
                 border: "1px solid #D4DFEC",
               }}
             >
               Followup-{followupNumber}
             </Box>


             {isLatest ? (
               <Chip
                 size="small"
                 icon={<EditOutlined sx={{ fontSize: 16 }} />}
                 label="Editable"
                   sx={{
                     bgcolor: "#ECFDF5",
                     color: "#065F46",
                     "& .MuiChip-icon": { color: "#065F46" },
                     fontWeight: 700,
                     border: "1px solid #A7F3D0",
                   }}
                 />
             ) : (
               <Chip
                 size="small"
                 icon={<LockOutlined sx={{ fontSize: 16 }} />}
                 label="Locked"
                   sx={{
                     bgcolor: "#F3F7FC",
                     color: "#475569",
                     "& .MuiChip-icon": { color: "#475569" },
                     fontWeight: 700,
                     border: "1px solid #D4DFEC",
                   }}
                 />
             )}


             {isAi && (
               <Tooltip title="Filled from the patient's call. Please check before relying on it.">
                 <Chip size="small" label="Filled by AI from call"
                   sx={{ bgcolor: "#EEF2FF", color: "#3730A3", fontWeight: 700, border: "1px solid #C7D2FE" }} />
               </Tooltip>
             )}
             <Box sx={{ ml: "auto", display: "flex", alignItems: "center", gap: 1 }}>
               <input
                 id={`retention-followup-report-${index}`}
                 type="file"
                 accept=".pdf,.jpg,.jpeg,.png,.webp"
                 hidden
                 disabled={!isLatest || uploadingIndex !== null}
                 onChange={(event) => {
                   const file = event.target.files?.[0];
                   handleReportUpload(index, file);
                   event.target.value = "";
                 }}
               />
               <Button
                 component="label"
                 htmlFor={`retention-followup-report-${index}`}
                 size="small"
                 variant="outlined"
                 disabled={!isLatest || uploadingIndex !== null}
                 startIcon={uploadingIndex === index ? <CircularProgress size={15} /> : <UploadFileOutlined />}
                 sx={{ whiteSpace: "nowrap", textTransform: "none" }}
               >
                 {uploadingIndex === index ? "Uploading…" : "Upload report"}
               </Button>
               <Button
                 size="small"
                 variant="outlined"
                 disabled={!Array.isArray(fup.reports) || fup.reports.length === 0}
                 startIcon={<VisibilityOutlined />}
                 onClick={() => setReportViewer(fup.reports || [])}
                 sx={{ whiteSpace: "nowrap", textTransform: "none" }}
               >
                 View report{fup.reports?.length === 1 ? "" : "s"}
               </Button>
               {(isAi || (!isOldest && isLatest)) && (
                 <Tooltip title="Delete follow-up">
                   <IconButton
                     onClick={() => removeFollowup(index)}
                     size="small"
                     sx={{
                       color: "#991B1B",
                       border: "1px solid #FEE2E2",
                       bgcolor: "#FEF2F2",
                       "&:hover": { bgcolor: "#FEE2E2" },
                       borderRadius: 999,
                     }}
                   >
                     <Delete fontSize="small" />
                   </IconButton>
                 </Tooltip>
               )}
             </Box>
           </Box>


           <Divider sx={{ mb: 2, borderColor: "#E3EAF3" }} />


           {/* Form grid */}
           <Grid container spacing={1.5}>
             <Grid item xs={12} sm={2.4}>
               <TextField
                 variant="outlined"
                 label="Date"
                 type="date"
                 InputLabelProps={{ shrink: true }}
                 fullWidth
                 value={fup.date}
                 onChange={(e) => handleChange(index, "date", e.target.value)}
                 inputProps={{
                   min: (() => {
                     const today = new Date();
                     return today.toISOString().split("T")[0];
                   })(),
                   max: (() => {
                     const today = new Date();
                     today.setDate(today.getDate() + 10);
                     return today.toISOString().split("T")[0];
                   })(),
                 }}
                 disabled={disabled}
                 sx={pillInputSx}
               />
             </Grid>


             {/* Taking supplements (capsule Select) */}
             <Grid item xs={12} sm={2.4}>
               <FormControl size="small" fullWidth disabled={disabled} sx={pillSelectSx}>
                 <InputLabel>Taking supplements</InputLabel>
                 <Select
                   label="Taking supplements"
                   value={fup.takingSupplements}
                   onChange={(e) => handleChange(index, "takingSupplements", e.target.value)}
                 >
                   <MenuItem value="Yes">Yes</MenuItem>
                   <MenuItem value="No">No</MenuItem>
                 </Select>
               </FormControl>
             </Grid>


             {/* Glucometer photos (capsule Select) */}
             <Grid item xs={12} sm={2.4}>
               <FormControl size="small" fullWidth disabled={disabled} sx={pillSelectSx}>
                 <InputLabel>Glucometer photos</InputLabel>
                 <Select
                   label="Glucometer photos"
                   value={fup.sendingGlucometerPhotos}
                   onChange={(e) =>
                     handleChange(index, "sendingGlucometerPhotos", e.target.value)
                   }
                 >
                   <MenuItem value="Yes">Yes</MenuItem>
                   <MenuItem value="No">No</MenuItem>
                 </Select>
               </FormControl>
             </Grid>


             {/* Fasting & PP sugars — ALWAYS GREEN OUTLINE */}
             <Grid item xs={12} sm={4.8}>
               <Box sx={{ display: "flex", gap: 1 }}>
                 <TextField
                   variant="outlined"
                   label="Fasting Sugar"
                   fullWidth
                   value={fup.currentSugar.fasting}
                   onChange={(e) => handleChange(index, "fasting", e.target.value)}
                   disabled={disabled}
                   InputProps={{
                     endAdornment: <InputAdornment position="end">mg/dL</InputAdornment>,
                     inputMode: "numeric",
                   }}
                   InputLabelProps={{ shrink: true }}
                   sx={alwaysFocusedCapsuleSx}
                 />
                 <TextField
                   variant="outlined"
                   label="PP Sugar"
                   fullWidth
                   value={fup.currentSugar.pp}
                   onChange={(e) => handleChange(index, "pp", e.target.value)}
                   disabled={disabled}
                   InputProps={{
                     endAdornment: <InputAdornment position="end">mg/dL</InputAdornment>,
                     inputMode: "numeric",
                   }}
                   InputLabelProps={{ shrink: true }}
                   sx={alwaysFocusedCapsuleSx}
                 />
               </Box>
             </Grid>


             {/* HbA1c test done (capsule Select) */}
             <Grid item xs={12} sm={2.4}>
               <FormControl size="small" fullWidth disabled={disabled} sx={pillSelectSx}>
                 <InputLabel>HbA1c test done</InputLabel>
                 <Select
                   label="HbA1c test done"
                   value={fup.hba1cTestDone}
                   onChange={(e) => handleChange(index, "hba1cTestDone", e.target.value)}
                 >
                   <MenuItem value="Yes">Yes</MenuItem>
                   <MenuItem value="No">No</MenuItem>
                 </Select>
               </FormControl>
             </Grid>


             {/* HbA1c Value — ALWAYS GREEN OUTLINE (only when visible) */}
             {fup.hba1cTestDone === "Yes" && (
               <Grid item xs={12} sm={2.4}>
                 <TextField
                   variant="outlined"
                   label="HbA1c Value"
                   fullWidth
                   value={fup.hba1cValue}
                   onChange={(e) => handleChange(index, "hba1cValue", e.target.value)}
                   disabled={disabled}
                   InputProps={{
                     endAdornment: <InputAdornment position="end">%</InputAdornment>,
                     inputMode: "decimal",
                   }}
                   InputLabelProps={{ shrink: true }}
                   sx={alwaysFocusedCapsuleSx}
                 />
               </Grid>
             )}


             {/* Drop (capsule Select) */}
             <Grid item xs={12} sm={2.4}>
               <FormControl size="small" fullWidth disabled={disabled} sx={pillSelectSx}>
                 <InputLabel>Drop</InputLabel>
                 <Select
                   label="Drop"
                   value={fup.drop}
                   onChange={(e) => handleChange(index, "drop", e.target.value)}
                 >
                   <MenuItem value="Yes">Yes</MenuItem>
                   <MenuItem value="No">No</MenuItem>
                 </Select>
               </FormControl>
             </Grid>


             {/* Notes & remarks — ALWAYS GREEN OUTLINE */}
             <Grid item xs={12} sm={fup.hba1cTestDone === "Yes" ? 4.8 : 7.2}>
               <Box>
                 <TextField
                   variant="outlined"
                   label="Notes & remarks"
                   placeholder=""
                   multiline
                   minRows={expandedNotes[fup.key] ? 2 : 1}
                   maxRows={expandedNotes[fup.key] ? undefined : 1}
                   fullWidth
                   value={fup.note}
                   onChange={(e) => handleChange(index, "note", e.target.value)}
                   inputRef={(node) => {
                     if (node) noteInputRefs.current[fup.key] = node;
                     else delete noteInputRefs.current[fup.key];
                   }}
                   disabled={disabled}
                   InputLabelProps={{ shrink: true }}
                   InputProps={{
                     endAdornment: notesWithMore[fup.key] ? (
                       <InputAdornment position="end" sx={{ alignSelf: "center", maxHeight: "none" }}>
                         <Button
                           size="small"
                           aria-expanded={Boolean(expandedNotes[fup.key])}
                           onClick={() => setExpandedNotes((current) => ({
                             ...current,
                             [fup.key]: !current[fup.key],
                           }))}
                           sx={{ px: 0.5, minWidth: 0, whiteSpace: "nowrap", textTransform: "none" }}
                         >
                           {expandedNotes[fup.key] ? "Read less" : "Read more"}
                         </Button>
                       </InputAdornment>
                     ) : null,
                   }}
                   sx={{
                     ...alwaysFocusedCapsuleSx,
                     "& .MuiOutlinedInput-root.MuiInputBase-multiline": {
                       height: "auto",
                       minHeight: expandedNotes[fup.key] ? 76 : 64,
                       alignItems: expandedNotes[fup.key] ? "flex-start" : "center",
                       px: 2,
                       py: expandedNotes[fup.key] ? 1.5 : 1,
                     },
                     "& .MuiInputBase-inputMultiline": {
                       p: 0,
                       lineHeight: 1.5,
                     },
                   }}
                 />
               </Box>
             </Grid>
           </Grid>
         </Paper>
       );
     })}
     <Dialog open={Boolean(reportViewer)} onClose={() => setReportViewer(null)} fullWidth maxWidth="sm">
       <DialogTitle>Retention follow-up reports</DialogTitle>
       <DialogContent dividers>
         {(reportViewer || []).map((report, reportIndex) => (
           <Box key={report.key || report.url || reportIndex} sx={{ py: 1, display: "flex", justifyContent: "space-between", gap: 2 }}>
             <Typography>{report.name || `Report ${reportIndex + 1}`}</Typography>
             <Button size="small" component="a" href={report.url} target="_blank" rel="noopener noreferrer">
               View
             </Button>
           </Box>
         ))}
       </DialogContent>
     </Dialog>
   </Box>
 );
};


export default RetentionFollowUp;

