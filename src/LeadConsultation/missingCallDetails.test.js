import { getMissingCallDetails, getPatientAge, leadToCallDetails } from "./missingCallDetails";

test("lists only unfilled patient details across both forms", () => {
  const missing = getMissingCallDetails({
    presales: { fastingSugar: 0, gender: "Female", notes: "  " },
    consultation: { currentMedications: ["Metformin"], selectedProducts: [], symptoms: ["  "] },
  });

  expect(missing.presales).not.toContain("Fasting Sugar Levels");
  expect(missing.presales).not.toContain("Gender");
  expect(missing.presales).toContain("Notes");
  expect(missing.consultation).not.toContain("Current Medications");
  expect(missing.consultation).toContain("Symptoms");
  expect(missing.consultation).toContain("Products Recommended");
  expect(missing.presales).not.toContain("Lead Status");
});

test("uses only a real patient age and ignores missing placeholders", () => {
  expect(getPatientAge({ age: 42 })).toBe(42);
  expect(getPatientAge({ meta: "37 · Delhi" })).toBe(37);
  expect(getPatientAge({ meta: "0, zero" })).toBeNull();
  expect(getPatientAge({ meta: "Delhi" })).toBeNull();
});

test("does not list values already recorded in follow-up history", () => {
  const missing = getMissingCallDetails({
    presales: {},
    consultation: {},
    followups: [{
      hba1cValue: "7.2",
      currentSugar: { fasting: "118", pp: "164" },
      note: "Filled by AI from call on 8 Dec: Patient is taking supplements regularly",
    }],
  });

  expect(missing.presales).not.toContain("HbA1c (%)");
  expect(missing.presales).not.toContain("Fasting Sugar Levels");
  expect(missing.presales).not.toContain("PP Sugar Levels");
  expect(missing.presales).not.toContain("Notes");
});

test("still recognises notes stored under the legacy retention field name", () => {
  const missing = getMissingCallDetails({ presales: {}, consultation: {}, followups: [{ rtNotes: "Legacy note" }] });
  expect(missing.presales).not.toContain("Notes");
});

test("checks all consultation records instead of only the first record", () => {
  const missing = getMissingCallDetails([
    { presales: { gender: "" }, consultation: {} },
    { presales: { gender: "Female" }, consultation: { familyHistory: "No" } },
  ]);

  expect(missing.presales).not.toContain("Gender");
  expect(missing.consultation).not.toContain("Family History of Diabetes");
});

test("recognizes clinical values saved in retention lead history", () => {
  const leadHistory = leadToCallDetails({
    details: { hba1c: 8, fastingSugar: 132, currentMedications: ["Metformin"] },
    followUps: [{ currentSugar: { pp: "176" } }],
  });
  const missing = getMissingCallDetails([{}, leadHistory]);

  expect(missing.presales).not.toContain("HbA1c (%)");
  expect(missing.presales).not.toContain("Fasting Sugar Levels");
  expect(missing.presales).not.toContain("PP Sugar Levels");
  expect(missing.consultation).not.toContain("Current Medications");
});
