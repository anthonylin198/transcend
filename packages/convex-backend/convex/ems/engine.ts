import type { PatientVitals, Scenario } from "./scenarios/types";

export type Disposition = "performed" | "considered" | "delegated";

export type RecordedAction = {
  type: string;
  id: string;
  disposition: Disposition;
  parameters: Record<string, string | number | boolean | string[]>;
  canonical: boolean;
};

export type VitalSnapshot = {
  stateId: string;
  reason: "measured" | "reassessment";
  vitals: PatientVitals;
};

export type AppliedTransition = {
  from: string;
  to: string;
  authoredAssumption: boolean;
  note?: string;
};

export type EngineState = {
  patientStateId: string;
  transportStatus: "none" | "transporting" | "arrived";
  actions: RecordedAction[];
  vitalSnapshots: VitalSnapshot[];
  transitions: AppliedTransition[];
  fieldImpression: string | null;
  radioReports: string[];
  toolResults: Record<string, unknown>;
};

export type ToolRequest = {
  toolCallId: string;
  name: string;
  arguments: unknown;
};

export type ToolOutcome = {
  state: EngineState;
  result: unknown;
  changed: boolean;
};

const ASSESSMENT_ALIASES: Record<string, string> = {
  bsi: "bsi",
  ppe: "bsi",
  gloves: "bsi",
  body_substance_isolation: "bsi",
  scene_safety: "scene_safety",
  scene: "scene_safety",
  scene_size_up: "scene_size_up",
  penman: "scene_size_up",
  general_impression: "general_impression",
  mental_status: "mental_status",
  avpu: "mental_status",
  gcs: "mental_status",
  loc: "mental_status",
  airway: "airway",
  breathing: "breathing",
  circulation: "circulation",
  patient_priority: "patient_priority",
  priority: "patient_priority",
  vital_signs: "vital_signs",
  vitals: "vital_signs",
  opqrst: "opqrst",
  sample: "sample",
  history: "sample",
  secondary_assessment: "secondary_assessment",
  secondary: "secondary_assessment",
  field_impression: "field_impression",
  impression: "field_impression",
  radio_report: "radio_report",
  radio: "radio_report",
  reassessment: "reassessment",
  reassess: "reassessment",
};

const ACTION_TYPES = new Set([
  "assessment",
  "intervention",
  "request_resource",
  "communication",
  "impression",
  "radio_report",
]);

const DISPOSITIONS = new Set<Disposition>([
  "performed",
  "considered",
  "delegated",
]);

export function createEngineState(scenario: Scenario): EngineState {
  return {
    patientStateId: scenario.initialStateId,
    transportStatus: "none",
    actions: [],
    vitalSnapshots: [],
    transitions: [],
    fieldImpression: null,
    radioReports: [],
    toolResults: {},
  };
}

export function applyTool(
  scenario: Scenario,
  state: EngineState,
  request: ToolRequest,
): ToolOutcome {
  if (request.toolCallId && state.toolResults[request.toolCallId]) {
    return {
      state,
      result: state.toolResults[request.toolCallId],
      changed: false,
    };
  }
  const args = isRecord(request.arguments) ? request.arguments : {};
  let result: unknown;
  let next = state;
  switch (request.name) {
    case "get_findings":
      result = getFindings(scenario, stringList(args.findingIds).slice(0, 24));
      break;
    case "ask_patient":
      result = askPatient(
        scenario,
        stringList(args.historyFields).slice(0, 12),
      );
      break;
    case "record_actions":
      ({ state: next, result } = recordActions(scenario, state, args.actions));
      break;
    case "get_vitals":
      ({ state: next, result } = getVitals(scenario, state));
      break;
    case "reassess_patient":
      ({ state: next, result } = reassess(scenario, state));
      break;
    case "update_transport_status":
      ({ state: next, result } = updateTransport(state, args.status));
      break;
    default:
      result = {
        error: `Unknown tool ${request.name}`,
      };
  }
  if (request.toolCallId) {
    next = {
      ...next,
      toolResults: { ...next.toolResults, [request.toolCallId]: result },
    };
  }
  return { state: next, result, changed: next !== state };
}

function getFindings(scenario: Scenario, ids: string[]) {
  const unique =
    ids.length > 0 ? [...new Set(ids.map(normalizeFindingId))] : [];
  if (unique.length === 0) {
    return {
      findings: [],
      instruction:
        "No finding ids were requested. Ask the student to be specific.",
    };
  }
  return {
    findings: unique.map((id) => resolveFinding(scenario, id)),
    instruction:
      "Speak only these findings. Skip entries with reveal false. If an entry is unavailable, say that information is not available. Do not add measurements, history, or advice.",
  };
}

function resolveFinding(scenario: Scenario, id: string) {
  const withheld = {
    id,
    available: false,
    reveal: false,
    reason: "not_a_spoken_finding",
    spoken: "",
  };
  switch (id) {
    case "scene.safety":
      return boolFinding(
        id,
        scenario.scene.safe,
        "The scene is safe.",
        "The scene is not safe.",
      );
    case "scene.hazards":
      return hazardFinding(scenario);
    case "scene.patient_count":
      return countFinding(scenario);
    case "scene.nature":
      return textFinding(
        id,
        scenario.scene.natureOfIllness,
        (value) => `The nature of the illness is ${value.toLowerCase()}.`,
      );
    case "scene.extrication":
      return boolFinding(
        id,
        scenario.scene.extricationRequired,
        "Extrication is required.",
        "No extrication is required.",
      );
    case "scene.spinal":
      return boolFinding(
        id,
        scenario.scene.spinalPrecautionsIndicated,
        "Spinal precautions are indicated.",
        "Spinal precautions are not indicated.",
      );
    case "scene.resources":
      return withheld;
    case "general.appearance":
      return textFinding(
        id,
        scenario.generalImpression.appearance,
        (value) => value,
      );
    case "general.location":
      return textFinding(
        id,
        scenario.patient.location,
        (value) => `The patient is in the ${locationPhrase(value)}.`,
      );
    case "general.tracks":
      return boolFinding(
        id,
        scenario.generalImpression.tracksProvider,
        "Yes. The patient tracks you as you approach.",
        "The patient does not track you as you approach.",
      );
    case "general.mental_status":
      return textFinding(
        id,
        scenario.generalImpression.mentalStatus,
        (value) => `The patient appears ${value.toLowerCase()}.`,
      );
    case "mental.person":
    case "mental.place":
    case "mental.event":
      return orientationFinding(scenario, id);
    case "mental.time":
      return textFinding(id, scenario.orientation.time, (value) =>
        value.toLowerCase() === "answers correctly"
          ? "The patient answers correctly."
          : value,
      );
    case "mental.status":
      return textFinding(
        id,
        scenario.generalImpression.mentalStatus,
        (value) => `The patient is ${value.toLowerCase()}.`,
      );
    case "mental.orientation":
      return orientationScore(scenario);
    case "mental.gcs":
      return numberFinding(
        id,
        scenario.orientation.gcs,
        (value) => `The Glasgow Coma Scale is ${value}.`,
      );
    case "primary.chief_complaint":
      return textFinding(
        id,
        scenario.primaryAssessment.chiefComplaint,
        (value) => `The chief complaint is ${value.toLowerCase()}.`,
      );
    case "primary.airway":
      return textFinding(
        id,
        scenario.primaryAssessment.airway,
        (value) => `The airway is ${value.toLowerCase()}.`,
      );
    case "primary.breathing":
      return {
        id,
        available: true,
        reveal: true,
        spoken: spokenBreathing(scenario),
      };
    case "primary.circulation":
      return {
        id,
        available: true,
        reveal: true,
        spoken: spokenCirculation(scenario),
      };
    case "primary.priority":
      return textFinding(
        id,
        scenario.primaryAssessment.patientPriority,
        (value) => (value.endsWith(".") ? value : `${value}.`),
      );
    case "secondary.observation":
    case "secondary.palpation":
    case "secondary.auscultation":
      return secondaryFinding(scenario, id);
    default:
      return {
        id,
        available: false,
        reveal: true,
        reason: "not_authored",
        spoken: "That finding is not available.",
      };
  }
}

function askPatient(scenario: Scenario, fields: string[]) {
  const unique = [...new Set(fields.map(normalizeFindingId))];
  const labored =
    scenario.primaryAssessment.breathing.effort?.toLowerCase() === "labored" ||
    (scenario.primaryAssessment.breathing.rate ?? 0) >= 24;
  return {
    speakAs: "patient",
    speechStyle: labored ? "short" : "natural",
    responses: unique.map((field) => patientField(scenario, field)),
    instruction:
      "Answer only these fields, in the patient's words. Use a short sentence when speechStyle is short. Do not volunteer the rest of the history. If authored text is a fragment, you may turn it into a short sentence without adding facts. If a field is unavailable, say you don't know or that it was not specified. Do not name a diagnosis.",
  };
}

function patientField(scenario: Scenario, field: string) {
  const table: Record<string, string | null> = {
    "identity.name": scenario.patient.name,
    "identity.age": String(scenario.patient.age),
    "orientation.person": scenario.orientation.person,
    "orientation.place": scenario.orientation.place,
    "orientation.event": scenario.orientation.event,
    "opqrst.onset": scenario.history.opqrst.onset,
    "opqrst.provocation": scenario.history.opqrst.provocation,
    "opqrst.quality": scenario.history.opqrst.quality,
    "opqrst.radiation": scenario.history.opqrst.radiation,
    "opqrst.severity":
      scenario.history.opqrst.severity === null
        ? null
        : String(scenario.history.opqrst.severity),
    "opqrst.time": scenario.history.opqrst.time,
    "sample.allergies": scenario.history.sample.allergies,
    "sample.past_medical_history": scenario.history.sample.pastMedicalHistory,
    "sample.last_oral_intake": scenario.history.sample.lastOralIntake,
    "sample.events": scenario.history.sample.eventsLeadingUp,
    "primary.chief_complaint": scenario.primaryAssessment.chiefComplaint,
  };
  if (field === "sample.medications") {
    return listField(
      field,
      scenario.history.sample.medications,
      "No medications.",
    );
  }
  if (field === "sample.signs_and_symptoms") {
    return listField(
      field,
      scenario.history.sample.signsAndSymptoms,
      "No signs or symptoms were specified.",
    );
  }
  if (!(field in table)) {
    return { field, available: false, authored: null };
  }
  const authored = table[field];
  return {
    field,
    available: authored !== null && authored !== "",
    authored,
  };
}

function recordActions(
  scenario: Scenario,
  state: EngineState,
  value: unknown,
): { state: EngineState; result: unknown } {
  const items = Array.isArray(value) ? value.slice(0, 20) : [];
  let next = state;
  const recorded = [];
  for (const item of items) {
    if (!isRecord(item)) continue;
    const rawId = typeof item.id === "string" ? item.id : "";
    if (!rawId.trim()) continue;
    const resolved = resolveAction(scenario, rawId);
    const type = ACTION_TYPES.has(String(item.type))
      ? String(item.type)
      : resolved.kind === "intervention"
        ? "intervention"
        : "assessment";
    const disposition = DISPOSITIONS.has(item.disposition as Disposition)
      ? (item.disposition as Disposition)
      : "performed";
    const parameters = sanitizeParameters(item.parameters);
    const summary =
      typeof item.summary === "string"
        ? item.summary
        : typeof parameters.summary === "string"
          ? parameters.summary
          : null;
    const existing = next.actions.find(
      (action) =>
        action.id === resolved.id &&
        (action.disposition === "performed" ||
          action.disposition === "delegated") &&
        (disposition === "performed" || disposition === "delegated"),
    );
    if (existing && resolved.kind === "intervention") {
      const merged = mergeParameters(existing.parameters, parameters);
      if (merged.changed) {
        next = {
          ...next,
          actions: next.actions.map((action) =>
            action === existing
              ? { ...action, parameters: merged.parameters }
              : action,
          ),
        };
      }
      recorded.push({
        id: resolved.id,
        disposition,
        alreadyRecorded: true,
        parametersUpdated: merged.changed,
      });
      continue;
    }
    if (
      next.actions.some(
        (action) =>
          action.id === resolved.id && action.disposition === disposition,
      ) &&
      resolved.kind !== "note"
    ) {
      recorded.push({ id: resolved.id, disposition, alreadyRecorded: true });
      continue;
    }
    const action: RecordedAction = {
      type,
      id: resolved.id,
      disposition,
      parameters,
      canonical: resolved.canonical,
    };
    next = { ...next, actions: [...next.actions, action] };
    if (
      (type === "impression" || resolved.id === "field_impression") &&
      summary
    ) {
      next = { ...next, fieldImpression: clip(summary, 400) };
    }
    if (
      (type === "radio_report" || resolved.id === "radio_report") &&
      summary
    ) {
      next = {
        ...next,
        radioReports: [...next.radioReports, clip(summary, 1200)],
      };
    }
    if (resolved.id === "rapid_transport" && countsClinically(disposition)) {
      if (next.transportStatus === "none") {
        next = { ...next, transportStatus: "transporting" };
      }
    }
    recorded.push({
      id: action.id,
      type: action.type,
      disposition: action.disposition,
      alreadyRecorded: false,
      canonical: action.canonical,
    });
  }
  return {
    state: next,
    result: {
      recorded,
      patientStateId: next.patientStateId,
      instruction:
        "Acknowledge a performed action briefly if needed. Do not repeat the whole list. Do not reveal new findings unless you also received them from a finding tool in this turn. Discussing an intervention is not the same as performing it.",
    },
  };
}

function getVitals(scenario: Scenario, state: EngineState) {
  const vitals = currentVitals(scenario, state);
  const already = state.vitalSnapshots.some(
    (snapshot) =>
      snapshot.stateId === state.patientStateId &&
      snapshot.reason === "measured",
  );
  const next = already
    ? state
    : {
        ...state,
        vitalSnapshots: [
          ...state.vitalSnapshots,
          {
            stateId: state.patientStateId,
            reason: "measured" as const,
            vitals,
          },
        ],
      };
  const baseline = state.vitalSnapshots.find(
    (snapshot) => snapshot.reason === "measured",
  );
  return {
    state: next,
    result: {
      patientStateId: state.patientStateId,
      tense: state.transitions.length === 0 ? "past" : "present",
      spoken: spokenVitals(
        vitals,
        state.transitions.length === 0 ? "past" : "present",
      ),
      baselineRecorded: Boolean(baseline),
      improved: false,
      instruction:
        "Report these vitals and nothing further. Do not change the patient's condition. Do not add a measurement that is not in the spoken text.",
    },
  };
}

function reassess(scenario: Scenario, state: EngineState) {
  let next = state;
  const done = new Set(
    next.actions
      .filter((action) => countsClinically(action.disposition))
      .map((action) => action.id),
  );
  const transition = scenario.stateTransitions.find((candidate) => {
    if (candidate.trigger !== "reassessment") return false;
    if (candidate.from !== next.patientStateId) return false;
    if (
      next.transitions.some(
        (item) => item.from === candidate.from && item.to === candidate.to,
      )
    ) {
      return false;
    }
    return candidate.requiredActions.every((id) => done.has(id));
  });
  if (transition) {
    next = {
      ...next,
      patientStateId: transition.to,
      transitions: [
        ...next.transitions,
        {
          from: transition.from,
          to: transition.to,
          authoredAssumption: transition.authoredAssumption,
          ...(transition.note ? { note: transition.note } : {}),
        },
      ],
    };
  }
  const vitals = currentVitals(scenario, next);
  const already = next.vitalSnapshots.some(
    (snapshot) =>
      snapshot.stateId === next.patientStateId &&
      snapshot.reason === "reassessment",
  );
  if (!already) {
    next = {
      ...next,
      vitalSnapshots: [
        ...next.vitalSnapshots,
        { stateId: next.patientStateId, reason: "reassessment", vitals },
      ],
    };
  }
  if (
    !next.actions.some(
      (action) =>
        action.id === "reassessment" && action.disposition === "performed",
    )
  ) {
    next = {
      ...next,
      actions: [
        ...next.actions,
        {
          type: "assessment",
          id: "reassessment",
          disposition: "performed",
          parameters: {},
          canonical: true,
        },
      ],
    };
  }
  return {
    state: next,
    result: {
      patientStateId: next.patientStateId,
      transition: transition
        ? {
            from: transition.from,
            to: transition.to,
            authoredAssumption: transition.authoredAssumption,
          }
        : null,
      spoken: spokenVitals(vitals, "present"),
      lungSounds: vitals.lungSounds,
      instruction: transition
        ? "Report the updated findings. This change was authored for the scenario. Do not invent any further improvement or decline."
        : "Report the current findings. The patient state did not change.",
    },
  };
}

function updateTransport(
  state: EngineState,
  value: unknown,
): { state: EngineState; result: unknown } {
  let status: EngineState["transportStatus"] | null = null;
  if (value === "arrived" || value === "transporting") status = value;
  if (!status) {
    return {
      state,
      result: { error: "Transport status must be transporting or arrived." },
    };
  }
  if (state.transportStatus === status) {
    return {
      state,
      result: { transportStatus: status, alreadyRecorded: true },
    };
  }
  if (state.transportStatus === "arrived" && status === "transporting") {
    return {
      state,
      result: { transportStatus: state.transportStatus, alreadyRecorded: true },
    };
  }
  return {
    state: { ...state, transportStatus: status },
    result: { transportStatus: status, alreadyRecorded: false },
  };
}

function resolveAction(
  scenario: Scenario,
  rawId: string,
): {
  id: string;
  canonical: boolean;
  kind: "assessment" | "intervention" | "note";
} {
  const token = normalizeActionId(rawId);
  const intervention = scenario.expectedInterventions.find(
    (item) =>
      normalizeActionId(item.id) === token ||
      item.aliases.some((alias) => normalizeActionId(alias) === token),
  );
  if (intervention) {
    return { id: intervention.id, canonical: true, kind: "intervention" };
  }
  const assessment = ASSESSMENT_ALIASES[token];
  if (assessment) {
    return { id: assessment, canonical: true, kind: "assessment" };
  }
  return { id: token || "unspecified", canonical: false, kind: "note" };
}

function currentVitals(scenario: Scenario, state: EngineState): PatientVitals {
  return (
    scenario.patientStates[state.patientStateId] ??
    scenario.patientStates[scenario.initialStateId]
  );
}

export function spokenVitals(
  vitals: PatientVitals,
  tense: "past" | "present",
): string {
  const is = tense === "past" ? "was" : "is";
  const are = tense === "past" ? "were" : "are";
  const bp =
    vitals.bloodPressure?.systolic != null &&
    vitals.bloodPressure.diastolic != null
      ? `${vitals.bloodPressure.systolic} over ${vitals.bloodPressure.diastolic}`
      : "not specified";
  const pulse = vitals.pulse != null ? String(vitals.pulse) : "not specified";
  const respirations =
    vitals.respiratoryRate != null
      ? String(vitals.respiratoryRate)
      : "not specified";
  const spo2 = vitals.spo2 != null ? `${vitals.spo2} percent` : "not specified";
  const sentences = [
    `Blood pressure ${is} ${bp}, pulse ${pulse}, respirations ${respirations}, and oxygen saturation ${spo2}${oxygenPhrase(vitals.oxygenDelivery)}.`,
  ];
  if (!vitals.skin) sentences.push(`Skin ${is} not specified.`);
  else if (vitals.skin.toLowerCase() === "improving") {
    sentences.push(`Skin signs ${are} improving.`);
  } else sentences.push(`Skin ${is} ${vitals.skin.toLowerCase()}.`);
  if (!vitals.pupils) sentences.push("Pupils are not specified.");
  else if (vitals.pupils.toUpperCase() === "PERRL")
    sentences.push("Pupils are PERRL.");
  else sentences.push(`Pupils are ${vitals.pupils}.`);
  if (!vitals.lungSounds) sentences.push("Lung sounds are not specified.");
  else sentences.push(`Lung sounds are ${vitals.lungSounds.toLowerCase()}.`);
  return sentences.join(" ");
}

function spokenBreathing(scenario: Scenario): string {
  const breathing = scenario.primaryAssessment.breathing;
  const descriptors = [breathing.quality, breathing.effort]
    .filter((item): item is string => Boolean(item))
    .map((item) => item.toLowerCase());
  let rate: string;
  if (breathing.rate != null && descriptors.length > 0) {
    rate = `Respirations are ${breathing.rate}, ${joinWords(descriptors)}.`;
  } else if (breathing.rate != null) {
    rate = `Respirations are ${breathing.rate}.`;
  } else if (descriptors.length > 0) {
    rate = `Breathing is ${joinWords(descriptors)}.`;
  } else rate = "Respiratory rate and effort are not specified.";
  const depth = breathing.depth
    ? `Respiratory depth is ${breathing.depth.toLowerCase()}.`
    : "Respiratory depth is not specified.";
  return `${rate} ${depth}`;
}

function spokenCirculation(scenario: Scenario): string {
  const circulation = scenario.primaryAssessment.circulation;
  const parts: string[] = [];
  parts.push(
    circulation.pulseQuality
      ? `The pulse is ${circulation.pulseQuality.toLowerCase()}.`
      : "Pulse quality is not specified.",
  );
  parts.push(
    circulation.skin
      ? `Skin is ${circulation.skin.toLowerCase()}.`
      : "Skin signs are not specified.",
  );
  parts.push(
    circulation.capillaryRefill
      ? `Capillary refill is ${circulation.capillaryRefill.toLowerCase()}.`
      : "Capillary refill is not specified.",
  );
  if (circulation.obviousBleeding === false)
    parts.push("There is no obvious bleeding.");
  else if (circulation.obviousBleeding === true)
    parts.push("There is obvious bleeding.");
  else parts.push("Obvious bleeding is not specified.");
  return parts.join(" ");
}

function hazardFinding(scenario: Scenario) {
  const hazards = scenario.scene.environmentalHazards;
  if (hazards === null) {
    return unavailable("scene.hazards");
  }
  if (hazards.length === 0) {
    return {
      id: "scene.hazards",
      available: true,
      reveal: true,
      spoken: "There are no environmental hazards.",
    };
  }
  return {
    id: "scene.hazards",
    available: true,
    reveal: true,
    spoken: `Environmental hazards: ${hazards.join(", ")}.`,
  };
}

function countFinding(scenario: Scenario) {
  const count = scenario.scene.patientCount;
  if (count === null) return unavailable("scene.patient_count");
  const spoken =
    count === 1 ? "There is one patient." : `There are ${count} patients.`;
  return { id: "scene.patient_count", available: true, reveal: true, spoken };
}

function orientationFinding(scenario: Scenario, id: string) {
  const value =
    id === "mental.person"
      ? scenario.orientation.person
      : id === "mental.place"
        ? scenario.orientation.place
        : scenario.orientation.event;
  if (!value) return unavailable(id);
  if (id === "mental.person") {
    return {
      id,
      available: true,
      reveal: true,
      spoken: `The patient says their name is ${value}.`,
    };
  }
  if (id === "mental.place") {
    return {
      id,
      available: true,
      reveal: true,
      spoken: `The patient says they are ${value.toLowerCase()}.`,
    };
  }
  return {
    id,
    available: true,
    reveal: true,
    spoken: `The patient says, "${value}"`,
  };
}

function orientationScore(scenario: Scenario) {
  const score = scenario.orientation.orientationScore;
  if (score === null) return unavailable("mental.orientation");
  return {
    id: "mental.orientation",
    available: true,
    reveal: true,
    spoken: `The patient is alert and oriented times ${score}.`,
  };
}

function secondaryFinding(scenario: Scenario, id: string) {
  const value =
    id === "secondary.observation"
      ? scenario.secondaryAssessment.observation
      : id === "secondary.palpation"
        ? scenario.secondaryAssessment.palpation
        : scenario.secondaryAssessment.auscultation;
  const label =
    id === "secondary.auscultation"
      ? "Auscultation"
      : id === "secondary.palpation"
        ? "Palpation"
        : "Observation";
  return textFinding(id, value, (authored) => `${label}: ${authored}.`);
}

function textFinding(
  id: string,
  value: string | null,
  speak: (value: string) => string,
) {
  if (!value) return unavailable(id);
  return { id, available: true, reveal: true, spoken: speak(value) };
}

function numberFinding(
  id: string,
  value: number | null,
  speak: (value: number) => string,
) {
  if (value === null) return unavailable(id);
  return { id, available: true, reveal: true, spoken: speak(value) };
}

function boolFinding(
  id: string,
  value: boolean | null,
  yes: string,
  no: string,
) {
  if (value === null) return unavailable(id);
  return { id, available: true, reveal: true, spoken: value ? yes : no };
}

function listField(field: string, values: string[] | null, empty: string) {
  if (values === null) return { field, available: false, authored: null };
  if (values.length === 0) return { field, available: true, authored: empty };
  return { field, available: true, authored: values.join(", ") };
}

function unavailable(id: string) {
  return {
    id,
    available: false,
    reveal: true,
    reason: "not_authored",
    spoken: "That finding is not specified.",
  };
}

function oxygenPhrase(delivery: string | null): string {
  if (!delivery) return "";
  if (delivery.toLowerCase() === "room air") return " on room air";
  const article = /^[aeiou]/i.test(delivery) ? "an" : "a";
  return ` on ${article} ${delivery.toLowerCase()}`;
}

function locationPhrase(location: string): string {
  return location.replace(/^(the|a|an)\s+/i, "").toLowerCase();
}

function joinWords(words: string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

function countsClinically(disposition: Disposition): boolean {
  return disposition === "performed" || disposition === "delegated";
}

function mergeParameters(
  existing: RecordedAction["parameters"],
  incoming: RecordedAction["parameters"],
): { parameters: RecordedAction["parameters"]; changed: boolean } {
  const parameters = { ...existing };
  let changed = false;
  for (const [key, value] of Object.entries(incoming)) {
    if (parameters[key] === undefined) {
      parameters[key] = value;
      changed = true;
    }
  }
  return { parameters, changed };
}

function sanitizeParameters(
  value: unknown,
): Record<string, string | number | boolean | string[]> {
  if (!isRecord(value)) return {};
  const parameters: Record<string, string | number | boolean | string[]> = {};
  for (const [key, entry] of Object.entries(value).slice(0, 20)) {
    if (typeof entry === "string") parameters[key] = clip(entry, 200);
    else if (typeof entry === "boolean") parameters[key] = entry;
    else if (typeof entry === "number" && Number.isFinite(entry))
      parameters[key] = entry;
    else if (Array.isArray(entry)) {
      parameters[key] = entry
        .filter((item): item is string => typeof item === "string")
        .slice(0, 12)
        .map((item) => clip(item, 80));
    }
  }
  return parameters;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function normalizeFindingId(value: string): string {
  return value.trim().toLowerCase().replace(/['"]/g, "").replace(/\s+/g, "");
}

function normalizeActionId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function clip(value: string, max: number): string {
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function engineForClient(state: EngineState) {
  return {
    patientStateId: state.patientStateId,
    transportStatus: state.transportStatus,
    actions: state.actions.map((action) => ({
      type: action.type,
      id: action.id,
      disposition: action.disposition,
      parameters: action.parameters,
    })),
    transitions: state.transitions,
    vitalSnapshots: state.vitalSnapshots,
    fieldImpression: state.fieldImpression,
    radioReports: state.radioReports,
  };
}
