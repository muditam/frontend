import { getMissingCallDetails } from "./missingCallDetails";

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
