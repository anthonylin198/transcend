import asthma from "./medical/respiratory/asthma-001.json";
import pulmonaryEmbolism from "./medical/respiratory/pulmonary-embolism-001.json";
import neurogenicShock from "./trauma/fall/neurogenic-shock-001.json";
import { selectScenario as pickScenario } from "./select";
import { validateScenario } from "./validate";
import { publicDispatch, type PublicDispatch, type Scenario } from "./types";

const scenarios = [
  validateScenario(asthma),
  validateScenario(pulmonaryEmbolism),
  validateScenario(neurogenicShock),
];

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
