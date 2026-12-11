import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import {
  estimateRealtimeCost,
  REALTIME_TURN_DETECTION,
} from "../convex/ems/config.ts";
import {
  applyTool,
  createEngineState,
  spokenVitals,
} from "../convex/ems/engine.ts";
import {
  applyRubric,
  buildDebriefRequest,
  validateDebrief,
} from "../convex/ems/evaluation.ts";
import type { EMSDebrief } from "../convex/ems/evaluation.ts";
import {
  assertAcceptsClinicalActions,
  sessionBelongsTo,
  shouldGenerateDebrief,
} from "../convex/ems/guards.ts";
import {
  buildFacilitatorInstructions,
  buildResumeContext,
} from "../convex/ems/prompts.ts";
import { selectScenario } from "../convex/ems/scenarios/select.ts";
import { publicDispatch } from "../convex/ems/scenarios/types.ts";
import { validateScenario } from "../convex/ems/scenarios/validate.ts";

const asthma = validateScenario(
  JSON.parse(
    readFileSync(
      new URL(
        "../convex/ems/scenarios/medical/respiratory/asthma-001.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ),
);

function state() {
  return createEngineState(asthma);
}

function tool(
  engineState: ReturnType<typeof state>,
  name: string,
  args: unknown,
  toolCallId = `${name}-${JSON.stringify(args)}`,
) {
  return applyTool(asthma, engineState, { toolCallId, name, arguments: args });
}

test("asthma scenario validates and selects by category", () => {
  assert.equal(asthma.id, "asthma-001");
  assert.equal(selectScenario([asthma], ["respiratory"])?.id, "asthma-001");
  assert.equal(selectScenario([asthma], ["pediatric"])?.id, "asthma-001");
  assert.equal(selectScenario([asthma], ["cardiac"]), null);
  assert.equal(
    selectScenario([asthma], ["respiratory"], () => 0)?.id,
    "asthma-001",
  );
});

test("dispatch does not reveal the diagnosis", () => {
  const dispatch = publicDispatch(asthma);
  const serialized = JSON.stringify(dispatch).toLowerCase();
  assert.equal(dispatch.chiefComplaint, "Difficulty breathing");
  assert.equal(serialized.includes("asthma"), false);
  assert.equal(serialized.includes(asthma.title.toLowerCase()), false);
  const instructions = buildFacilitatorInstructions(dispatch.message);
  assert.equal(instructions.includes(asthma.title), false);
  assert.equal(instructions.toLowerCase().includes("asthma"), false);
});

test("scene, history, and grouped findings come from the scenario", () => {
  const findings = tool(state(), "get_findings", {
    findingIds: [
      "scene.safety",
      "scene.hazards",
      "scene.patient_count",
      "scene.nature",
      "scene.extrication",
      "scene.resources",
      "primary.airway",
      "primary.breathing",
      "primary.circulation",
      "not.a.real.finding",
    ],
  }).result as { findings: { id: string; spoken: string; reveal?: boolean }[] };
  const spoken = Object.fromEntries(
    findings.findings.map((finding) => [finding.id, finding.spoken]),
  );
  assert.match(spoken["scene.safety"], /scene is safe/i);
  assert.match(spoken["scene.hazards"], /no environmental hazards/i);
  assert.match(spoken["scene.patient_count"], /one patient/i);
  assert.match(spoken["scene.nature"], /difficulty breathing/i);
  assert.match(spoken["scene.extrication"], /no extrication/i);
  assert.equal(
    findings.findings.find((finding) => finding.id === "scene.resources")
      ?.reveal,
    false,
  );
  assert.match(spoken["primary.airway"], /open, clear, maintainable/i);
  assert.match(spoken["primary.breathing"], /26/);
  assert.match(spoken["primary.breathing"], /not specified/i);
  assert.match(spoken["primary.circulation"], /delayed/i);
  assert.match(spoken["primary.circulation"], /no obvious bleeding/i);
  assert.match(spoken["not.a.real.finding"], /not available/i);
  assert.equal(JSON.stringify(findings).includes(asthma.title), false);
});

test("patient history answers only the requested fields", () => {
  const result = tool(state(), "ask_patient", {
    historyFields: ["identity.name", "sample.medications", "sample.allergies"],
  }).result as { responses: { field: string; authored: string }[] };
  assert.deepEqual(
    result.responses.map((item) => item.authored),
    ["Sam", "Albuterol inhaler", "None reported"],
  );
});

test("vitals stay on the initial state until a qualifying reassessment", () => {
  let engine = state();
  const first = tool(engine, "get_vitals", { type: "current" }, "vitals-1");
  engine = first.state;
  const vitals = first.result as {
    spoken: string;
    patientStateId: string;
    improved: boolean;
  };
  assert.equal(vitals.patientStateId, "initial");
  assert.equal(vitals.improved, false);
  assert.match(vitals.spoken, /148 over 88/);
  assert.match(vitals.spoken, /93 percent on room air/);
  assert.equal(engine.patientStateId, "initial");

  const again = tool(engine, "get_vitals", { type: "current" }, "vitals-2");
  assert.equal(again.state.vitalSnapshots.length, 1);
  assert.equal(again.state.patientStateId, "initial");
});

test("considering oxygen does not count, and performing it does not improve the patient yet", () => {
  let engine = state();
  engine = tool(
    engine,
    "record_actions",
    {
      actions: [
        {
          type: "intervention",
          id: "oxygen",
          disposition: "considered",
          parameters: {},
        },
      ],
    },
    "consider",
  ).state;
  engine = tool(engine, "reassess_patient", {}, "reassess-considered").state;
  assert.equal(engine.patientStateId, "initial");

  const performed = tool(
    engine,
    "record_actions",
    {
      actions: [
        {
          type: "intervention",
          id: "nrb",
          disposition: "performed",
          parameters: { device: "non_rebreather", flowRateLpm: 15 },
        },
      ],
    },
    "oxygen",
  );
  engine = performed.state;
  assert.equal(
    engine.actions.filter(
      (action) =>
        action.id === "administer_oxygen" && action.disposition === "performed",
    ).length,
    1,
  );
  assert.equal(engine.patientStateId, "initial");
  const vitals = tool(engine, "get_vitals", { type: "current" }, "baseline");
  assert.match((vitals.result as { spoken: string }).spoken, /93 percent/);
});

test("authored reassessment transition returns the improving vitals once", () => {
  let engine = state();
  engine = tool(
    engine,
    "record_actions",
    {
      actions: [
        {
          type: "intervention",
          id: "oxygen",
          disposition: "delegated",
          parameters: { flowRateLpm: 15 },
        },
      ],
    },
    "delegated-oxygen",
  ).state;
  const reassessed = tool(engine, "reassess_patient", {}, "reassess-1");
  engine = reassessed.state;
  const result = reassessed.result as {
    patientStateId: string;
    spoken: string;
    transition: { authoredAssumption: boolean } | null;
  };
  assert.equal(result.patientStateId, "improving");
  assert.equal(result.transition?.authoredAssumption, true);
  assert.match(result.spoken, /140 over 84/);
  assert.match(result.spoken, /96 percent on a non-rebreather mask/);
  assert.match(result.spoken, /improving/i);
  const repeat = tool(engine, "reassess_patient", {}, "reassess-2");
  assert.equal(repeat.state.transitions.length, 1);
  assert.equal(repeat.state.patientStateId, "improving");
});

test("duplicate tool calls and repeated interventions do not double-apply", () => {
  let engine = state();
  const first = tool(
    engine,
    "record_actions",
    {
      actions: [
        {
          type: "intervention",
          id: "administer_oxygen",
          disposition: "performed",
        },
      ],
    },
    "same-call",
  );
  const second = tool(
    first.state,
    "record_actions",
    {
      actions: [
        {
          type: "intervention",
          id: "administer_oxygen",
          disposition: "performed",
        },
      ],
    },
    "same-call",
  );
  assert.equal(second.changed, false);
  assert.equal(second.state.actions.length, 1);
  const third = tool(
    first.state,
    "record_actions",
    {
      actions: [
        { type: "intervention", id: "oxygen", disposition: "performed" },
      ],
    },
    "another-call",
  );
  assert.equal(
    third.state.actions.filter((action) => action.id === "administer_oxygen")
      .length,
    1,
  );
});

test("unknown findings are not replaced with normal values", () => {
  const result = tool(state(), "get_findings", {
    findingIds: ["labs.troponin", "primary.breathing"],
  }).result as { findings: { spoken: string }[] };
  assert.match(result.findings[0].spoken, /not available/i);
  assert.doesNotMatch(result.findings[0].spoken, /normal/i);
});

test("guards reject other users and closed calls", () => {
  assert.equal(sessionBelongsTo({ profileId: "a" }, "a"), true);
  assert.equal(sessionBelongsTo({ profileId: "a" }, "b"), false);
  assert.equal(sessionBelongsTo(null, "a"), false);
  assert.throws(() => assertAcceptsClinicalActions("completed"));
  assert.doesNotThrow(() => assertAcceptsClinicalActions("active"));
  assert.equal(shouldGenerateDebrief("none"), true);
  assert.equal(shouldGenerateDebrief("failed"), true);
  assert.equal(shouldGenerateDebrief("pending"), false);
  assert.equal(shouldGenerateDebrief("ready"), false);
});

test("turn detection waits through pauses and cost uses token rates", () => {
  assert.equal(REALTIME_TURN_DETECTION.type, "semantic_vad");
  assert.equal(REALTIME_TURN_DETECTION.eagerness, "low");
  const cost = estimateRealtimeCost({
    inputTextTokens: 100,
    outputTextTokens: 50,
    inputAudioTokens: 1000,
    outputAudioTokens: 500,
    cachedTextTokens: 0,
    cachedAudioTokens: 0,
  });
  assert.ok(Math.abs(cost - 0.02018) < 0.000001);
});

test("resume context and debrief request include the call without the title", () => {
  const resume = buildResumeContext({
    patientStateId: "initial",
    transportStatus: "none",
    actions: [{ id: "administer_oxygen", disposition: "performed" }],
    recentTranscript: [
      { speaker: "student", content: "I am applying oxygen." },
    ],
  });
  assert.match(resume, /administer_oxygen/);
  assert.equal(resume.includes(asthma.title), false);
  const request = buildDebriefRequest({
    scenario: asthma,
    transcript: [
      { speaker: "student", content: "Scene is safe.", interrupted: false },
    ],
    events: [{ eventType: "record_actions", summary: "oxygen" }],
    engine: { patientStateId: "initial" },
    transcriptIncomplete: true,
  });
  assert.match(request.input, /Scene is safe/);
  assert.match(request.input, /asthma-001/);
  assert.match(request.instructions, /educational estimate/i);
});

test("rubric ignores uncertain items and rejects a partial category set", () => {
  const debrief = sampleDebrief();
  debrief.categories = debrief.categories.map((category) =>
    category.id === "scene"
      ? {
          ...category,
          items: [
            {
              label: "Scene safety",
              status: "completed",
              feedback: "",
              evidence: "",
            },
            { label: "BSI", status: "uncertain", feedback: "", evidence: "" },
          ],
        }
      : {
          ...category,
          items: [
            {
              label: category.name,
              status: "missed",
              feedback: "",
              evidence: "",
            },
          ],
        },
  );
  const scored = applyRubric(debrief);
  assert.equal(
    scored.categories.find((item) => item.id === "scene")?.score,
    100,
  );
  assert.equal(
    scored.categories.find((item) => item.id === "primary")?.score,
    0,
  );
  assert.notEqual(scored.overallScore, null);
  const invalid = structuredClone(sampleDebrief());
  invalid.categories = invalid.categories.slice(0, 3);
  assert.throws(() => validateDebrief(invalid));
});

test("initial vitals helper matches the authored numbers", () => {
  assert.match(
    spokenVitals(asthma.patientStates.initial, "past"),
    /pulse 126, respirations 26/,
  );
});

function sampleDebrief(): EMSDebrief {
  return validateDebrief({
    overallScore: 10,
    overallSummary: "A practice estimate, not a certification result.",
    criticalOmissions: [],
    categories: [
      "scene",
      "primary",
      "mental",
      "priority",
      "history",
      "secondary",
      "reasoning",
      "interventions",
      "transport",
      "reassessment",
      "radio",
      "communication",
    ].map((id) => ({
      id,
      name: id,
      score: 0,
      summary: "Reviewed.",
      items: [
        { label: id, status: "not_applicable", feedback: "", evidence: "" },
      ],
    })),
    strengths: [],
    improvements: [],
    radioReport: {
      summary: "No report.",
      completedElements: [],
      missingElements: ["ETA"],
      inaccurateElements: [],
      exampleImprovedReport: "Age, sex, complaint, vitals, treatment, ETA.",
    },
    clinicalReasoning: {
      summary: "Not enough information.",
      fieldImpression: "Not stated.",
      feedback: "State an impression when the assessment supports one.",
    },
    recommendedStudyTopics: ["Respiratory emergencies"],
    evaluationLimitations: [],
  });
}
