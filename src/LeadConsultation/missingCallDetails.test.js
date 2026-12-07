import { getMissingCallDetails, getPatientAge } from "./missingCallDetails";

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
