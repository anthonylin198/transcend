import asthma from "./medical/respiratory/asthma-001.json";
import { selectScenario as pickScenario } from "./select";
import { validateScenario } from "./validate";
import type { Scenario } from "./types";

const scenarios = [validateScenario(asthma)];

export function listScenarios(): Scenario[] {
  return scenarios;
}

export function getScenario(id: string): Scenario | null {
  return scenarios.find((scenario) => scenario.id === id) ?? null;
}

export function selectScenario(
  categories: string[],
  random: () => number = Math.random,
  scenarioId?: string,
): Scenario | null {
  if (scenarioId) return getScenario(scenarioId);
  return pickScenario(scenarios, categories, random);
}
