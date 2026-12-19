import type {
  ActionPriority,
  AssessmentType,
  Difficulty,
  PatientVitals,
  ProviderLevel,
  ReviewStatus,
  Scenario,
} from "./types";

const ASSESSMENT_TYPES = new Set<AssessmentType>(["medical", "trauma"]);
const PROVIDER_LEVELS = new Set<ProviderLevel>(["BLS", "ALS"]);
const DIFFICULTIES = new Set<Difficulty>([
  "beginner",
  "intermediate",
  "advanced",
]);
const PRIORITIES = new Set<ActionPriority>(["critical", "expected"]);
const REVIEW = new Set<ReviewStatus>(["pending", "reviewed", "draft"]);

export class ScenarioValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScenarioValidationError";
  }
}

function fail(path: string, message: string): never {
  throw new ScenarioValidationError(`${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, "expected an object");
  return value;
}

function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    fail(path, "expected a non-empty string");
  }
  return value.trim();
}

function textOrNull(value: unknown, path: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") fail(path, "expected a string or null");
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function boolOrNull(value: unknown, path: string): boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "boolean") fail(path, "expected a boolean or null");
  return value;
}

function numberOrNull(value: unknown, path: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(path, "expected a number or null");
  }
  return value;
}

function stringList(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) fail(path, "expected an array of strings");
  return value.map((item, index) => text(item, `${path}[${index}]`));
}

function textRecord(value: unknown, path: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record(value, path)).map(([key, item]) => [
      key,
      text(item, `${path}.${key}`),
    ]),
  );
}

function stringListOrNull(value: unknown, path: string): string[] | null {
  if (value === null || value === undefined) return null;
  return stringList(value, path);
}

function scalarParam(value: unknown, path: string): string | number | boolean {
  if (
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    return value;
  }
  fail(path, "expected a string, number, or boolean");
}

function vitals(value: unknown, path: string): PatientVitals {
  const source = record(value, path);
  const bloodPressure = source.bloodPressure;
  let pressure: PatientVitals["bloodPressure"] = null;
  if (bloodPressure !== null && bloodPressure !== undefined) {
    const bp = record(bloodPressure, `${path}.bloodPressure`);
    pressure = {
      systolic: numberOrNull(bp.systolic, `${path}.bloodPressure.systolic`),
      diastolic: numberOrNull(bp.diastolic, `${path}.bloodPressure.diastolic`),
    };
  }
  return {
    bloodPressure: pressure,
    pulse: numberOrNull(source.pulse, `${path}.pulse`),
    respiratoryRate: numberOrNull(
      source.respiratoryRate,
      `${path}.respiratoryRate`,
    ),
    spo2: numberOrNull(source.spo2, `${path}.spo2`),
    oxygenDelivery: textOrNull(source.oxygenDelivery, `${path}.oxygenDelivery`),
    skin: textOrNull(source.skin, `${path}.skin`),
    pupils: textOrNull(source.pupils, `${path}.pupils`),
    lungSounds: textOrNull(source.lungSounds, `${path}.lungSounds`),
    ...(source.bloodGlucose !== undefined
      ? {
          bloodGlucose: numberOrNull(
            source.bloodGlucose,
            `${path}.bloodGlucose`,
          ),
        }
      : {}),
    ...(source.notes !== undefined
      ? { notes: textOrNull(source.notes, `${path}.notes`) }
      : {}),
  };
}

export function validateScenario(input: unknown): Scenario {
  const source = record(input, "scenario");
  if (source.schemaVersion !== 1) {
    fail("schemaVersion", "only schema version 1 is supported");
  }
  const version = source.version;
  if (
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1
  ) {
    fail("version", "expected a positive integer");
  }

  const assessmentType = source.assessmentType;
  if (!ASSESSMENT_TYPES.has(assessmentType as AssessmentType)) {
    fail("assessmentType", "expected medical or trauma");
  }
  const providerLevel = source.providerLevel;
  if (!PROVIDER_LEVELS.has(providerLevel as ProviderLevel)) {
    fail("providerLevel", "expected BLS or ALS");
  }
  const difficulty = source.difficulty;
  if (!DIFFICULTIES.has(difficulty as Difficulty)) {
    fail("difficulty", "expected beginner, intermediate, or advanced");
  }

  const dispatch = record(source.dispatch, "dispatch");
  const patient = record(source.patient, "patient");
  const scene = record(source.scene, "scene");
  const impression = record(source.generalImpression, "generalImpression");
  const orientation = record(source.orientation, "orientation");
  const primary = record(source.primaryAssessment, "primaryAssessment");
  const breathing = record(primary.breathing, "primaryAssessment.breathing");
  const circulation = record(
    primary.circulation,
    "primaryAssessment.circulation",
  );
  const history = record(source.history, "history");
  const opqrst = record(history.opqrst, "history.opqrst");
  const sample = record(history.sample, "history.sample");
  const secondary = record(source.secondaryAssessment, "secondaryAssessment");
  const states = record(source.patientStates, "patientStates");
  const reassessment = record(source.reassessment, "reassessment");
  const radio = record(source.radioReport, "radioReport");
  const evaluation = record(source.evaluation, "evaluation");
  const origin = record(source.source, "source");

  const patientStates: Scenario["patientStates"] = {};
  for (const [id, value] of Object.entries(states)) {
    if (!/^[a-z0-9_]+$/.test(id))
      fail(`patientStates.${id}`, "invalid state id");
    patientStates[id] = vitals(value, `patientStates.${id}`);
  }
  if (Object.keys(patientStates).length === 0) {
    fail("patientStates", "at least one patient state is required");
  }
  const initialStateId =
    source.initialStateId === undefined
      ? "initial"
      : text(source.initialStateId, "initialStateId");
  if (!patientStates[initialStateId]) {
    fail("initialStateId", "does not match a patient state");
  }

  if (!Array.isArray(source.expectedInterventions)) {
    fail("expectedInterventions", "expected an array");
  }
  const expectedInterventions = source.expectedInterventions.map(
    (item, index) => {
      const path = `expectedInterventions[${index}]`;
      const intervention = record(item, path);
      const priority = intervention.priority ?? "expected";
      if (!PRIORITIES.has(priority as ActionPriority)) {
        fail(`${path}.priority`, "expected critical or expected");
      }
      const parameters = intervention.sourceParameters;
      let sourceParameters:
        | Record<string, string | number | boolean>
        | undefined;
      if (parameters !== undefined) {
        const raw = record(parameters, `${path}.sourceParameters`);
        sourceParameters = {};
        for (const [key, value] of Object.entries(raw)) {
          sourceParameters[key] = scalarParam(
            value,
            `${path}.sourceParameters.${key}`,
          );
        }
      }
      return {
        id: text(intervention.id, `${path}.id`),
        description: text(intervention.description, `${path}.description`),
        aliases: intervention.aliases
          ? stringList(intervention.aliases, `${path}.aliases`)
          : [text(intervention.id, `${path}.id`)],
        ...(sourceParameters ? { sourceParameters } : {}),
        ...(intervention.medicationChecks
          ? {
              medicationChecks: stringList(
                intervention.medicationChecks,
                `${path}.medicationChecks`,
              ),
            }
          : {}),
        priority: priority as ActionPriority,
      };
    },
  );
  const interventionIds = new Set(expectedInterventions.map((item) => item.id));
  if (interventionIds.size !== expectedInterventions.length) {
    fail("expectedInterventions", "duplicate intervention id");
  }

  if (!Array.isArray(source.stateTransitions)) {
    fail("stateTransitions", "expected an array");
  }
  const stateTransitions = source.stateTransitions.map((item, index) => {
    const path = `stateTransitions[${index}]`;
    const transition = record(item, path);
    const from = text(transition.from, `${path}.from`);
    const to = text(transition.to, `${path}.to`);
    if (!patientStates[from] || !patientStates[to]) {
      fail(path, "from and to must be authored patient states");
    }
    const requiredActions = stringList(
      transition.requiredActions,
      `${path}.requiredActions`,
    );
    for (const actionId of requiredActions) {
      if (!interventionIds.has(actionId)) {
        fail(
          path,
          `required action ${actionId} is not an expected intervention`,
        );
      }
    }
    if (typeof transition.authoredAssumption !== "boolean") {
      fail(`${path}.authoredAssumption`, "expected a boolean");
    }
    return {
      from,
      to,
      requiredActions,
      trigger: text(transition.trigger, `${path}.trigger`),
      authoredAssumption: transition.authoredAssumption,
      ...(transition.note !== undefined
        ? { note: text(transition.note, `${path}.note`) }
        : {}),
    };
  });

  const review = origin.clinicalReviewStatus;
  if (!REVIEW.has(review as ReviewStatus)) {
    fail("source.clinicalReviewStatus", "expected pending, reviewed, or draft");
  }
  if (typeof origin.protocolSpecific !== "boolean") {
    fail("source.protocolSpecific", "expected a boolean");
  }
  const rubricVersion = evaluation.rubricVersion;
  if (
    typeof rubricVersion !== "number" ||
    !Number.isInteger(rubricVersion) ||
    rubricVersion < 1
  ) {
    fail("evaluation.rubricVersion", "expected a positive integer");
  }
  const criticalActionIds = stringList(
    evaluation.criticalActionIds,
    "evaluation.criticalActionIds",
  );
  for (const actionId of criticalActionIds) {
    if (!interventionIds.has(actionId)) {
      fail(
        "evaluation.criticalActionIds",
        `${actionId} is not an expected intervention`,
      );
    }
  }
  if (!Array.isArray(evaluation.checklist)) {
    fail("evaluation.checklist", "expected an array");
  }
  const checklist = evaluation.checklist.map((item, index) => {
    const path = `evaluation.checklist[${index}]`;
    const entry = record(item, path);
    if (typeof entry.critical !== "boolean") {
      fail(`${path}.critical`, "expected a boolean");
    }
    return {
      category: text(entry.category, `${path}.category`),
      label: text(entry.label, `${path}.label`),
      critical: entry.critical,
    };
  });

  const age = patient.age;
  if (typeof age !== "number" || !Number.isFinite(age) || age < 0) {
    fail("patient.age", "expected a non-negative number");
  }

  return {
    schemaVersion: 1,
    version,
    id: text(source.id, "id"),
    title: text(source.title, "title"),
    categories: stringList(source.categories, "categories"),
    assessmentType: assessmentType as AssessmentType,
    providerLevel: providerLevel as ProviderLevel,
    difficulty: difficulty as Difficulty,
    dispatch: {
      chiefComplaint: text(dispatch.chiefComplaint, "dispatch.chiefComplaint"),
      location: text(dispatch.location, "dispatch.location"),
      message: text(dispatch.message, "dispatch.message"),
    },
    patient: {
      name: textOrNull(patient.name, "patient.name"),
      age,
      sex: text(patient.sex, "patient.sex"),
      location: text(patient.location, "patient.location"),
    },
    scene: {
      safe: boolOrNull(scene.safe, "scene.safe"),
      environmentalHazards: stringListOrNull(
        scene.environmentalHazards,
        "scene.environmentalHazards",
      ),
      patientCount: numberOrNull(scene.patientCount, "scene.patientCount"),
      natureOfIllness: textOrNull(
        scene.natureOfIllness,
        "scene.natureOfIllness",
      ),
      additionalResourcesExpected: stringList(
        scene.additionalResourcesExpected,
        "scene.additionalResourcesExpected",
      ),
      extricationRequired: boolOrNull(
        scene.extricationRequired,
        "scene.extricationRequired",
      ),
      spinalPrecautionsIndicated: boolOrNull(
        scene.spinalPrecautionsIndicated,
        "scene.spinalPrecautionsIndicated",
      ),
    },
    generalImpression: {
      appearance: textOrNull(
        impression.appearance,
        "generalImpression.appearance",
      ),
      tracksProvider: boolOrNull(
        impression.tracksProvider,
        "generalImpression.tracksProvider",
      ),
      mentalStatus: textOrNull(
        impression.mentalStatus,
        "generalImpression.mentalStatus",
      ),
    },
    orientation: {
      person: textOrNull(orientation.person, "orientation.person"),
      place: textOrNull(orientation.place, "orientation.place"),
      time: textOrNull(orientation.time, "orientation.time"),
      event: textOrNull(orientation.event, "orientation.event"),
      orientationScore: numberOrNull(
        orientation.orientationScore,
        "orientation.orientationScore",
      ),
      gcs: numberOrNull(orientation.gcs, "orientation.gcs"),
    },
    primaryAssessment: {
      chiefComplaint: textOrNull(
        primary.chiefComplaint,
        "primaryAssessment.chiefComplaint",
      ),
      airway: textOrNull(primary.airway, "primaryAssessment.airway"),
      breathing: {
        rate: numberOrNull(breathing.rate, "primaryAssessment.breathing.rate"),
        effort: textOrNull(
          breathing.effort,
          "primaryAssessment.breathing.effort",
        ),
        quality: textOrNull(
          breathing.quality,
          "primaryAssessment.breathing.quality",
        ),
        depth: textOrNull(breathing.depth, "primaryAssessment.breathing.depth"),
      },
      circulation: {
        capillaryRefill: textOrNull(
          circulation.capillaryRefill,
          "primaryAssessment.circulation.capillaryRefill",
        ),
        obviousBleeding: boolOrNull(
          circulation.obviousBleeding,
          "primaryAssessment.circulation.obviousBleeding",
        ),
        pulseQuality: textOrNull(
          circulation.pulseQuality,
          "primaryAssessment.circulation.pulseQuality",
        ),
        skin: textOrNull(
          circulation.skin,
          "primaryAssessment.circulation.skin",
        ),
      },
      patientPriority: textOrNull(
        primary.patientPriority,
        "primaryAssessment.patientPriority",
      ),
    },
    history: {
      ...(history.informant !== undefined
        ? { informant: textOrNull(history.informant, "history.informant") }
        : {}),
      opqrst: {
        onset: textOrNull(opqrst.onset, "history.opqrst.onset"),
        provocation: textOrNull(
          opqrst.provocation,
          "history.opqrst.provocation",
        ),
        quality: textOrNull(opqrst.quality, "history.opqrst.quality"),
        radiation: textOrNull(opqrst.radiation, "history.opqrst.radiation"),
        severity: numberOrNull(opqrst.severity, "history.opqrst.severity"),
        time: textOrNull(opqrst.time, "history.opqrst.time"),
      },
      sample: {
        signsAndSymptoms: stringListOrNull(
          sample.signsAndSymptoms,
          "history.sample.signsAndSymptoms",
        ),
        allergies: textOrNull(sample.allergies, "history.sample.allergies"),
        medications: stringListOrNull(
          sample.medications,
          "history.sample.medications",
        ),
        pastMedicalHistory: textOrNull(
          sample.pastMedicalHistory,
          "history.sample.pastMedicalHistory",
        ),
        lastOralIntake: textOrNull(
          sample.lastOralIntake,
          "history.sample.lastOralIntake",
        ),
        eventsLeadingUp: textOrNull(
          sample.eventsLeadingUp,
          "history.sample.eventsLeadingUp",
        ),
      },
      ...(history.additional !== undefined
        ? { additional: textRecord(history.additional, "history.additional") }
        : {}),
    },
    secondaryAssessment: {
      observation: textOrNull(
        secondary.observation,
        "secondaryAssessment.observation",
      ),
      palpation: textOrNull(
        secondary.palpation,
        "secondaryAssessment.palpation",
      ),
      auscultation: textOrNull(
        secondary.auscultation,
        "secondaryAssessment.auscultation",
      ),
      ...(secondary.regions !== undefined
        ? {
            regions: textRecord(
              secondary.regions,
              "secondaryAssessment.regions",
            ),
          }
        : {}),
    },
    patientStates,
    initialStateId,
    expectedInterventions,
    stateTransitions,
    reassessment: {
      intervalMinutes: numberOrNull(
        reassessment.intervalMinutes,
        "reassessment.intervalMinutes",
      ),
      patientClassification: textOrNull(
        reassessment.patientClassification,
        "reassessment.patientClassification",
      ),
    },
    radioReport: {
      requiredElements: stringList(
        radio.requiredElements,
        "radioReport.requiredElements",
      ),
    },
    evaluation: {
      rubricVersion,
      expectedFieldImpression: text(
        evaluation.expectedFieldImpression,
        "evaluation.expectedFieldImpression",
      ),
      criticalActionIds,
      checklist,
    },
    source: {
      type: text(origin.type, "source.type"),
      protocolSpecific: origin.protocolSpecific,
      clinicalReviewStatus: review as ReviewStatus,
      ...(origin.notes !== undefined
        ? { notes: text(origin.notes, "source.notes") }
        : {}),
    },
  };
}
