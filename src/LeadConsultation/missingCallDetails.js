// Keep these labels aligned with the patient-detail inputs in the two LMS forms.
// Workflow controls (lead status, assignee, checklist, upload) are not patient details.
export const CALL_DETAIL_FIELDS = {
  presales: [
    ["doctorCons", "Doctor Consultation By"],
    ["hba1c", "HbA1c (%)"],
    ["lastTestDone", "Last Test Done"],
    ["fastingSugar", "Fasting Sugar Levels"],
    ["ppSugar", "PP Sugar Levels"],
    ["durationOfDiabetes", "Duration of Diabetes"],
    ["gender", "Gender"],
    ["dietType", "Diet Type"],
    ["weight", "Weight (kg)"],
    ["sittingTime", "Sitting Time"],
    ["exerciseRoutine", "Exercise Routine"],
    ["outsideMeals", "Outside Meals"],
    ["timeOfSleep", "Time of Sleep"],
    ["notes", "Notes"],
  ],
  consultation: [
    ["currentMedications", "Current Medications"],
    ["sideEffects", "Side Effects"],
    ["suddenSugarFluctuations", "Sudden Sugar Fluctuations"],
    ["familyHistory", "Family History of Diabetes"],
    ["monitorBloodSugar", "Monitor Blood Sugar"],
    ["sugarCravings", "Sugar Cravings"],
    ["symptoms", "Symptoms"],
    ["otherConditions", "Other Conditions"],
    ["stressLevel", "Stress Level"],
    ["painInLiver", "Pain in Liver"],
    ["gutIssues", "Gut Issues"],
    ["energyLevels", "Energy Levels"],
    ["sleepQuality", "Sleep Quality"],
    ["notesCons", "Notes (cons)"],
    ["selectedProducts", "Products Recommended"],
  ],
};

const hasValue = value => {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasValue);
  return true; // 0 and false are entered values, not blanks.
};

const FOLLOWUP_EQUIVALENTS = {
  "presales.hba1c": followup => followup?.hba1cValue,
  "presales.fastingSugar": followup => followup?.currentSugar?.fasting,
  "presales.ppSugar": followup => followup?.currentSugar?.pp,
  // Retention follow-ups use `note`; keep the older `rtNotes` name for legacy records.
  "presales.notes": followup => followup?.note || followup?.rtNotes,
};

function isRecorded(records, section, key) {
  if (records.some(record => hasValue(record?.[section]?.[key]))) return true;

  const readFollowupValue = FOLLOWUP_EQUIVALENTS[`${section}.${key}`];
  if (!readFollowupValue) return false;
  return records.some(record => (Array.isArray(record?.followups) ? record.followups : [])
    .some(followup => hasValue(readFollowupValue(followup))));
}

export function getMissingCallDetails(details) {
  // Older data can contain more than one consultation document. A detail is
  // missing only when it is absent from every saved document and follow-up.
  const records = (Array.isArray(details) ? details : [details]).filter(Boolean);
  return Object.fromEntries(Object.entries(CALL_DETAIL_FIELDS).map(([section, fields]) => [
    section,
    fields.filter(([key]) => !isRecorded(records, section, key)).map(([, label]) => label),
  ]));
}

export function leadToCallDetails(lead) {
  if (!lead || typeof lead !== "object") return null;
  const details = lead.details && typeof lead.details === "object" ? lead.details : {};
  return {
    // Lead.details is the saved history used by retention. Its keys map to the
    // same patient facts split between the Presales and Consultation forms.
    presales: details,
    consultation: details,
    followups: Array.isArray(lead.followUps) ? lead.followUps : [],
  };
}

export function getPatientAge(patient) {
  const directAge = Number(patient?.age);
  if (Number.isInteger(directAge) && directAge > 0 && directAge <= 120) return directAge;

  const meta = typeof patient?.meta === "string" ? patient.meta : "";
  const match = meta.match(/^\s*(\d{1,3})(?:\s*(?:years?|yrs?)(?:\s+old)?|\s*y\/?o)?(?=\s*(?:[·,|]|$))/i);
  const metaAge = Number(match?.[1]);
  return Number.isInteger(metaAge) && metaAge > 0 && metaAge <= 120 ? metaAge : null;
}
