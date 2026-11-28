export const CALL_TYPES = [
  { id: "cardiac", label: "Cardiac" },
  { id: "respiratory", label: "Respiratory" },
  { id: "trauma", label: "Trauma" },
  { id: "neurological", label: "Neurological" },
  { id: "abdominal", label: "Abdominal" },
  { id: "overdose", label: "Overdose" },
  { id: "allergic", label: "Allergic reaction" },
  { id: "diabetic", label: "Diabetic" },
  { id: "obstetric", label: "Obstetric" },
  { id: "pediatric", label: "Pediatric" },
  { id: "behavioral", label: "Behavioral" },
  { id: "environmental", label: "Environmental" },
] as const;

export type CallTypeId = (typeof CALL_TYPES)[number]["id"];
