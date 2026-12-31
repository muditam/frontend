import React, { useState, useEffect } from "react";
import {
  Box,
  Grid,
  TextField,
  MenuItem,
  Button,
  FormControl,
  InputLabel,
  Select,
  Typography,
  Tooltip,
  FormControlLabel,
  Checkbox,
  IconButton,
} from "@mui/material";
import axios from "axios";
import useLiveCallForm from './useLiveCallForm';
import CallAutofillStatus from './CallAutofillStatus';
import StickyNote2Icon from '@mui/icons-material/StickyNote2';
import CustomerExpertNotes from '../CustomerExpertNotes';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

const cellStyle = { minWidth: 0 };

const Presales = ({ customerId, parentLeadStatus }) => {
  const [notesOpen, setNotesOpen] = useState(false);
  const [formData, setFormData] = useState({
    leadStatus: "New Lead",
    hba1c: "",
    lastTestDone: "",
    fastingSugar: "",
    ppSugar: "",
    durationOfDiabetes: "",
    gender: "",
    dietType: "",
    weight: "",
    sittingTime: "",
    exerciseRoutine: "",
    outsideMeals: "",
    timeOfSleep: "",
    notes: "",
    assignExpert: "",
    doctorCons: "",
    file: null,
  });

  const leadStatusOptions = [
    "New Lead",
    "CONS Scheduled",
    "CONS Done",
    "Call Back Later",
    "Sales Done",
    "On Follow Up",
    "CNP",
    "Switch Off",
    "General Query",
    "Fake Lead",
    "Invalid Number",
    "Not Interested",
    "Ordered from Other Sources",
    "language barrier",
    "Budget issue",
  ];

  const [filePreviewUrl, setFilePreviewUrl] = useState("");

  const [checklist, setChecklist] = useState({
    confirmedCustomerIdentity: false,
    confirmedLeadInquiry: false,
    introducedSelfAndCompany: false,
    explainedConsultationProcess: false,
    mentionedFreeDoctorConsultation: false,
    explainedAllRoundApproach: false,
    discussedLifestyleChanges: false,
    mentionedPriceRange: false,
    gotCustomerAgreement: false,
    callTransferPitch: false,
    introduceDoctor: false,
  });

  const checklistItems = [
    {
      label: "Confirmed customer identity",
      name: "confirmedCustomerIdentity",
      tooltip:
        "Namaste Sir, I hope meri baat Manish ji se ho rahi hai. Aapne hamari website/Facebook pr form fill kiya tha jisme bataya tha ki aap Noida se hain, umar 45 saal hai aur aapke sugar levels 250 chal rahe hain.",
    },
    {
      label: "Confirmed Lead Inquiry",
      name: "confirmedLeadInquiry",
      tooltip:
        "Aapne hamari website/Facebook pr form fill kiya tha... (This confirms that the lead has previously expressed interest.)",
    },
    {
      label: "Introduced self and company",
      name: "introducedSelfAndCompany",
      tooltip:
        "Main Neeraj hoon, Muditam Ayurveda se, hum diabetes management mei help karte hain, and diabetes ki root cause pr kaam karte hain.",
    },
    {
      label: "Explained consultation process",
      name: "explainedConsultationProcess",
      tooltip:
        "Sabse pehle, main aapse kuch sawaal karunga, aur aapki file prepare karunga... phir aapki call mein hamare doctor ko transfer kar dunga...",
    },
    {
      label: "Mentioned free doctor consultation",
      name: "mentionedFreeDoctorConsultation",
      tooltip: "Doctor consultation free hai, iski koi cost nahi hai.",
    },
    {
      label: "Explained all-round approach",
      name: "explainedAllRoundApproach",
      tooltip:
        "Hum ek all round approach follow karte hain, jisme aapko required supplements denge aur blood test karwayenge.",
    },
    {
      label: "Discussed lifestyle changes",
      name: "discussedLifestyleChanges",
      tooltip:
        "Hum strict diets nahi dete, but lifestyle changes batayenge jo aapko follow karne padenge.",
    },
    {
      label: "Mentioned price range (₹3,000-3,500)",
      name: "mentionedPriceRange",
      tooltip:
        "Apki monthly cost Rs.3000 se Rs.3500 ke beech hogi, aur doctor ke assessment ke baad final confirmation hoga.",
    },
    {
      label: "Got customer agreement to proceed",
      name: "gotCustomerAgreement",
      tooltip:
        "Agar aap agree hain, to hum aage badh sakte hain... Okay sir, mujhe bataye.",
    },
    {
      label: "Call transfer pitch",
      name: "callTransferPitch",
      tooltip:
        "Maine aapki details le li hain aur system mein update kar di hain. Ab main aapki call ko hold par daal raha hoon aur doctor ke paas transfer kar raha hoon.",
    },
    {
      label: "Introduce Doctor",
      name: "introduceDoctor",
      tooltip:
        "Main line par hi rahunga, aur call transfer ke baad doctor aapki baat karenge.",
    },
  ];

  const [assignExpertOptions, setAssignExpertOptions] = useState([]);
  const callForm = useLiveCallForm({ api, customerId, section: 'presales', onData: saved => {
    setFormData(prev => ({ ...prev, ...saved }));
    if (saved.checklist) setChecklist(saved.checklist);
  } });

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        const employeeResponse = await api.get("/api/employees");
        if (!isMounted) return;

        const filteredEmployees = (employeeResponse.data || []).filter(
          (emp) => emp.status === "active" && emp.role === "Retention Agent"
        );
        setAssignExpertOptions(filteredEmployees);
      } catch (error) {
        console.error(
          "Error fetching presales data:",
          error?.response?.data || error.message
        );
      }
    };

    fetchData();

    return () => {
      isMounted = false;
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [customerId]);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      leadStatus: parentLeadStatus,
    }));
  }, [parentLeadStatus]);

  const autoSavePresales = (updatedFormData, updatedChecklist, changedField) => {
    if (!customerId) return;

    const dataToSave = {
      ...updatedFormData,
      file: updatedFormData.file ? updatedFormData.file.name : "",
      checklist: updatedChecklist,
    };

    delete dataToSave.notes;

    if (dataToSave.weight === "") {
      dataToSave.weight = null;
    } else if (dataToSave.weight !== undefined && dataToSave.weight !== null) {
      dataToSave.weight = Number(dataToSave.weight);
    }

    if (dataToSave.assignExpert === "") {
      delete dataToSave.assignExpert;
    }

    const partial = changedField === 'checklist' ? { checklist: updatedChecklist } : { [changedField]: dataToSave[changedField] };
    callForm.save(partial).catch((error) =>
      console.error(
        "Error auto-saving presales data:",
        error?.response?.data || error.message
      )
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    callForm.markEdited(name);
    const updatedFormData = { ...formData, [name]: value };
    setFormData(updatedFormData);

    if (name !== "notes") {
      autoSavePresales(updatedFormData, checklist, name);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        alert("File size should be less than 1MB.");
        return;
      }

      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }

      const url = URL.createObjectURL(file);
      setFilePreviewUrl(url);

      const updatedFormData = { ...formData, file };
      setFormData(updatedFormData);
      autoSavePresales(updatedFormData, checklist, 'file');
    }
  };

  const handleFileButtonClick = () => {
    if (filePreviewUrl) {
      window.open(filePreviewUrl, "_blank");
    }
  };

  const handleCheckboxChange = (e) => {
    const { name, checked } = e.target;
    const updatedChecklist = { ...checklist, [name]: checked };
    setChecklist(updatedChecklist);
    autoSavePresales(formData, updatedChecklist, 'checklist');
  };

  const handleSaveNotes = () => {
    if (!customerId) return;

    callForm.save({ notes: formData.notes })
      .catch((error) =>
        console.error(
          "Error saving notes:",
          error?.response?.data || error.message
        )
      );
  };

  const isAssignExpertEditable =
    parentLeadStatus === "CONS Scheduled" || formData.leadStatus === "CONS Done";

  return (
    <Box sx={{
      display: "flex", flexDirection: "column", minHeight: "100%", minWidth: 0,
      "@media (min-width: 821px)": { flexDirection: "row" },
      "@media (min-width: 821px) and (max-width: 1199px)": {
        "& .MuiInputBase-root, & .MuiInputLabel-root": { fontSize: "0.75rem" },
        "& .MuiTypography-body2, & .MuiTypography-subtitle2": { fontSize: "0.75rem" },
        "& .MuiTypography-caption": { fontSize: "0.65rem" },
        "& .MuiButton-root": { fontSize: "0.68rem", minWidth: 0, px: 0.75 },
        "& .MuiButton-startIcon": { mr: 0.5, ml: 0 },
        "& .MuiSelect-select": { pl: 1, pr: "24px !important" },
        "& .MuiOutlinedInput-input": { px: 1 },
        "& .MuiInputBase-multiline .MuiInputBase-input": { px: 0 },
      },
    }}>
      <Box sx={{
        width: "100%", boxSizing: "border-box", minWidth: 0, p: 2,
        "@media (min-width: 821px)": { width: notesOpen ? "70%" : "80%" },
        "@media (min-width: 821px) and (max-width: 1199px)": { p: 1 },
      }}>
        <CallAutofillStatus provenance={callForm.provenance} saveError={callForm.saveError} onConfirm={field => callForm.save({ [field.field.split('.')[1]]: field.value }).catch(() => {})} />
        <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 1 }}>
          <Tooltip title={notesOpen ? "Close expert notes" : "Expert notes"}>
            <IconButton aria-label="Expert notes" aria-expanded={notesOpen} aria-controls="customer-expert-notes-content" onClick={() => setNotesOpen(value => !value)} sx={{ width: 34, height: 34, border: "1px solid #d1ddeb", borderRadius: 2, color: notesOpen ? "#1565c0" : "#526783", bgcolor: notesOpen ? "#eff6ff" : "#fff" }}>
              <StickyNote2Icon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
        <form>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <TextField
                name="hba1c"
                label="HbA1c (%)"
                type="number"
                size="small"
                fullWidth
                value={formData.hba1c}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Last Test Done</InputLabel>
                <Select
                  name="lastTestDone"
                  value={formData.lastTestDone}
                  label="Last Test Done"
                  onChange={handleChange}
                >
                  <MenuItem value="Within the last month">
                    Within the last month
                  </MenuItem>
                  <MenuItem value="Within the last 3 months">
                    Within the last 3 months
                  </MenuItem>
                  <MenuItem value="Within the last 6 months">
                    Within the last 6 months
                  </MenuItem>
                  <MenuItem value="Within the last year">
                    Within the last year
                  </MenuItem>
                  <MenuItem value="More than a year ago">
                    More than a year ago
                  </MenuItem>
                  <MenuItem value="Never">Never</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <TextField
                name="fastingSugar"
                label="Fasting Sugar Levels"
                type="number"
                size="small"
                fullWidth
                value={formData.fastingSugar}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <TextField
                name="ppSugar"
                label="PP Sugar Levels"
                type="number"
                size="small"
                fullWidth
                value={formData.ppSugar}
                onChange={handleChange}
              />
            </Grid>

            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Duration of Diabetes</InputLabel>
                <Select
                  name="durationOfDiabetes"
                  value={formData.durationOfDiabetes}
                  label="Duration of Diabetes"
                  onChange={handleChange}
                >
                  <MenuItem value="Less than 1 year">Less than 1 year</MenuItem>
                  <MenuItem value="1-3 years">1-3 years</MenuItem>
                  <MenuItem value="4-5 years">4-5 years</MenuItem>
                  <MenuItem value="6-10 years">6-10 years</MenuItem>
                  <MenuItem value="More than 10 years">
                    More than 10 years
                  </MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Gender</InputLabel>
                <Select
                  name="gender"
                  value={formData.gender}
                  label="Gender"
                  onChange={handleChange}
                >
                  <MenuItem value="Male">Male</MenuItem>
                  <MenuItem value="Female">Female</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Diet Type</InputLabel>
                <Select
                  name="dietType"
                  value={formData.dietType}
                  label="Diet Type"
                  onChange={handleChange}
                >
                  <MenuItem value="Vegetarian">Vegetarian</MenuItem>
                  <MenuItem value="Non-vegetarian">Non-vegetarian</MenuItem>
                  <MenuItem value="Eggetarian">Eggetarian</MenuItem>
                  <MenuItem value="Vegan">Vegan</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <TextField
                name="weight"
                label="Weight (kg)"
                type="number"
                size="small"
                fullWidth
                value={formData.weight}
                onChange={handleChange}
              />
            </Grid>

            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Sitting Time</InputLabel>
                <Select
                  name="sittingTime"
                  value={formData.sittingTime}
                  label="Sitting Time"
                  onChange={handleChange}
                >
                  <MenuItem value="Less than 1 hour">Less than 1 hour</MenuItem>
                  <MenuItem value="1-2 hours">1-2 hours</MenuItem>
                  <MenuItem value="3-4 hours">3-4 hours</MenuItem>
                  <MenuItem value="5-6 hours">5-6 hours</MenuItem>
                  <MenuItem value="7-8 hours">7-8 hours</MenuItem>
                  <MenuItem value="9-10 hours">9-10 hours</MenuItem>
                  <MenuItem value="More than 10 hours">
                    More than 10 hours
                  </MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Exercise Routine</InputLabel>
                <Select
                  name="exerciseRoutine"
                  value={formData.exerciseRoutine}
                  label="Exercise Routine"
                  onChange={handleChange}
                >
                  <MenuItem value="Daily">Daily</MenuItem>
                  <MenuItem value="4-5 times a week">4-5 times a week</MenuItem>
                  <MenuItem value="2-3 times a week">2-3 times a week</MenuItem>
                  <MenuItem value="Once a week">Once a week</MenuItem>
                  <MenuItem value="Rarely">Rarely</MenuItem>
                  <MenuItem value="Never">Never</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Outside Meals</InputLabel>
                <Select
                  name="outsideMeals"
                  value={formData.outsideMeals}
                  label="Outside Meals"
                  onChange={handleChange}
                >
                  <MenuItem value="Daily">Daily</MenuItem>
                  <MenuItem value="4-5 times a week">4-5 times a week</MenuItem>
                  <MenuItem value="2-3 times a week">2-3 times a week</MenuItem>
                  <MenuItem value="Once a week">Once a week</MenuItem>
                  <MenuItem value="Rarely">Rarely</MenuItem>
                  <MenuItem value="Never">Never</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} sx={cellStyle}>
              <FormControl fullWidth size="small">
                <InputLabel>Time of Sleep</InputLabel>
                <Select
                  name="timeOfSleep"
                  value={formData.timeOfSleep}
                  label="Time of Sleep"
                  onChange={handleChange}
                >
                  <MenuItem value="6-7 hours">6-7 hours</MenuItem>
                  <MenuItem value="7-8 hours">7-8 hours</MenuItem>
                  <MenuItem value="8-9 hours">8-9 hours</MenuItem>
                  <MenuItem value="9-10 hours">9-10 hours</MenuItem>
                  <MenuItem value="More than 10 hours">
                    More than 10 hours
                  </MenuItem>
                  <MenuItem value="Less than 6 hours">
                    Less than 6 hours
                  </MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} sm={8} sx={cellStyle}>
              <TextField
                label="Notes and Address"
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                fullWidth
                size="small"
                multiline
                rows={3}
              />
            </Grid>

            <Grid item xs={12} sm={4} sx={cellStyle}>
              <Button
                variant="outlined"
                size="small"
                component="label"
                fullWidth
                sx={{ borderColor: "black", color: "black" }}
              >
                Upload File
                <input type="file" hidden onChange={handleFileChange} />
              </Button>
              {formData.file && (
                <Button
                  variant="text"
                  size="small"
                  onClick={handleFileButtonClick}
                >
                  Preview File
                </Button>
              )}
            </Grid>

            <Grid item xs={12}>
              <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
                <Button
                  variant="contained"
                  size="small"
                  sx={{ background: "black", color: "#fff" }}
                  onClick={handleSaveNotes}
                >
                  Save Notes
                </Button>
              </Box>
            </Grid>
          </Grid>
        </form>
      </Box>

      <Box sx={{
        width: "100%", minWidth: 0, boxSizing: "border-box",
        "@media (min-width: 821px)": { width: notesOpen ? "30%" : "20%" },
      }}>
        <CustomerExpertNotes customerId={customerId} open={notesOpen} onClose={() => setNotesOpen(false)} />
      <Box
        sx={{
          width: "100%",
          boxSizing: "border-box",
          minWidth: 0,
          p: 2,
          "@media (min-width: 821px) and (max-width: 1199px)": {
            p: 1,
            "& .MuiTypography-h6": { fontSize: "0.75rem" },
            "& .MuiFormControlLabel-label": { fontSize: "0.65rem" },
            "& .MuiCheckbox-root": { p: "4px" },
            "& .MuiCheckbox-root .MuiSvgIcon-root": { fontSize: 18 },
          },
          bgcolor: "#e0e0e0",
          borderLeft: "1px solid #ccc",
        }}
      >
        <Typography
          variant="h6"
          align="center"
          sx={{ fontSize: "0.9rem", fontWeight: "bold", color: "black" }}
        >
          Call Checklist
        </Typography>
        {checklistItems.map((item) => (
          <Tooltip key={item.name} title={item.tooltip} placement="right" arrow>
            <FormControlLabel
              control={
                <Checkbox
                  name={item.name}
                  checked={checklist[item.name] || false}
                  onChange={handleCheckboxChange}
                  sx={{
                    "& .MuiTypography-root": { fontSize: "0.7rem" },
                    p: "6px",
                  }}
                />
              }
              label={item.label}
              sx={{
                "& .MuiFormControlLabel-label": {
                  fontSize: "0.7rem",
                  color: "black",
                },
                margin: "1px 0",
              }}
            />
          </Tooltip>
        ))}
      </Box>
      </Box>
    </Box>
  );
};

export default Presales;
