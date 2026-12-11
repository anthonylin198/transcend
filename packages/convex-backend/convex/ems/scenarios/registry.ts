import asthma from "./medical/respiratory/asthma-001.json";
import pulmonaryEmbolism from "./medical/respiratory/pulmonary-embolism-001.json";
import tuberculosis from "./medical/respiratory/tuberculosis-001.json";
import asthmaInhaler from "./medical/respiratory/asthma-002.json";
import asthmaExpiredInhaler from "./medical/respiratory/asthma-003.json";
import pneumonia from "./medical/respiratory/pneumonia-001.json";
import leftHeartFailure from "./medical/cardiac/left-heart-failure-001.json";
import acuteMi from "./medical/cardiac/acute-mi-001.json";
import rightHeartFailure from "./medical/cardiac/right-heart-failure-001.json";
import hyperventilation from "./medical/behavioral/hyperventilation-001.json";
import giBleed from "./medical/abdominal/gi-bleed-001.json";
import malloryWeiss from "./medical/abdominal/mallory-weiss-001.json";
import appendicitis from "./medical/abdominal/appendicitis-001.json";
import cholecystitis from "./medical/abdominal/cholecystitis-001.json";
import flu from "./medical/abdominal/flu-001.json";
import opioidOverdose from "./medical/overdose/opioid-overdose-001.json";
import ectopicPregnancy from "./medical/obstetric/ectopic-pregnancy-001.json";
import ectopicPregnancyHome from "./medical/obstetric/ectopic-pregnancy-002.json";
import preeclampsia from "./medical/obstetric/preeclampsia-001.json";
import stroke from "./medical/neurological/stroke-001.json";
import tia from "./medical/neurological/tia-001.json";
import seizure from "./medical/neurological/seizure-001.json";
import hypoglycemiaElderAbuse from "./medical/diabetic/hypoglycemia-elder-abuse-001.json";
import dkaStreetFair from "./medical/diabetic/dka-001.json";
import dkaHallway from "./medical/diabetic/dka-002.json";
import hypoglycemia from "./medical/diabetic/hypoglycemia-001.json";
import febrileSeizure from "./medical/pediatric/febrile-seizure-001.json";
import neurogenicShock from "./trauma/fall/neurogenic-shock-001.json";
import fallHemorrhage from "./trauma/fall/fall-hemorrhage-001.json";
import headTraumaHorse from "./trauma/fall/head-trauma-horse-001.json";
import traumaticAsphyxia from "./trauma/vehicle/traumatic-asphyxia-001.json";
import autoVsPed from "./trauma/vehicle/auto-vs-ped-001.json";
import cardiacTamponade from "./trauma/vehicle/cardiac-tamponade-001.json";
import pneumothorax from "./trauma/chest/pneumothorax-001.json";
import crushInjury from "./trauma/chest/crush-injury-001.json";
import gunshotChest from "./trauma/penetrating/gunshot-chest-001.json";
import burnFall from "./trauma/burn/burn-fall-001.json";
import { selectScenario as pickScenario } from "./select";
import { validateScenario } from "./validate";
import { publicDispatch, type PublicDispatch, type Scenario } from "./types";

const scenarios = [
  asthma,
  pulmonaryEmbolism,
  tuberculosis,
  asthmaInhaler,
  asthmaExpiredInhaler,
  pneumonia,
  leftHeartFailure,
  acuteMi,
  rightHeartFailure,
  hyperventilation,
  giBleed,
  malloryWeiss,
  appendicitis,
  cholecystitis,
  flu,
  opioidOverdose,
  ectopicPregnancy,
  ectopicPregnancyHome,
  preeclampsia,
  stroke,
  tia,
  seizure,
  hypoglycemiaElderAbuse,
  dkaStreetFair,
  dkaHallway,
  hypoglycemia,
  febrileSeizure,
  neurogenicShock,
  fallHemorrhage,
  headTraumaHorse,
  traumaticAsphyxia,
  autoVsPed,
  cardiacTamponade,
  pneumothorax,
  crushInjury,
  gunshotChest,
  burnFall,
].map(validateScenario);

/** A stable key for the call picker. Scenario ids can name the diagnosis. */
export function callKey(scenario: Scenario): string {
  let hash = 0x811c9dc5;
  for (const character of `callready:${scenario.id}`) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `call-${hash.toString(16).padStart(8, "0")}`;
}

export function listScenarios(): Scenario[] {
  return scenarios;
}

export function listCalls(): (PublicDispatch & {
  key: string;
  difficulty: Scenario["difficulty"];
  assessmentType: Scenario["assessmentType"];
})[] {
  return scenarios.map((scenario) => ({
    key: callKey(scenario),
    difficulty: scenario.difficulty,
    assessmentType: scenario.assessmentType,
    ...publicDispatch(scenario),
  }));
}

export function getScenario(id: string): Scenario | null {
  return scenarios.find((scenario) => scenario.id === id) ?? null;
}

export function getScenarioByCallKey(key: string): Scenario | null {
  return scenarios.find((scenario) => callKey(scenario) === key) ?? null;
}

export function selectScenario(
  categories: string[],
  random: () => number = Math.random,
  scenarioId?: string,
): Scenario | null {
  if (scenarioId) return getScenario(scenarioId);
  return pickScenario(scenarios, categories, random);
}
