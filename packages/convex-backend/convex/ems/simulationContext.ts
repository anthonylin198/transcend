import type { Scenario } from "./scenarios/types";

/**
 * Clinical facts the facilitator needs during the call.
 * Evaluation fields stay out and are sent only to the debrief.
 * The scenario id and title stay out because they name the diagnosis.
 */
export function simulationContext(scenario: Scenario) {
  return {
    schemaVersion: scenario.schemaVersion,
    version: scenario.version,
    categories: scenario.categories,
    assessmentType: scenario.assessmentType,
    providerLevel: scenario.providerLevel,
    difficulty: scenario.difficulty,
    dispatch: scenario.dispatch,
    patient: scenario.patient,
    scene: scenario.scene,
    generalImpression: scenario.generalImpression,
    orientation: scenario.orientation,
    primaryAssessment: scenario.primaryAssessment,
    history: scenario.history,
    secondaryAssessment: scenario.secondaryAssessment,
    patientStates: scenario.patientStates,
    initialStateId: scenario.initialStateId,
    expectedInterventions: scenario.expectedInterventions,
    stateTransitions: scenario.stateTransitions,
    reassessment: scenario.reassessment,
    source: {
      type: scenario.source.type,
      protocolSpecific: scenario.source.protocolSpecific,
      clinicalReviewStatus: scenario.source.clinicalReviewStatus,
      ...(scenario.source.notes ? { notes: scenario.source.notes } : {}),
    },
  };
}
