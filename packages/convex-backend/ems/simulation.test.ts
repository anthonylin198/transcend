import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import {
  estimateChatCost,
  estimateRealtimeCost,
  parseTextUsage,
  REALTIME_TURN_DETECTION,
} from "../convex/ems/config.ts";
import {
  applyRubric,
  buildDebriefRequest,
  validateDebrief,
  withEvaluationLimits,
} from "../convex/ems/evaluation.ts";
import type { EMSDebrief } from "../convex/ems/evaluation.ts";
import {
  assertAcceptsClinicalActions,
  sessionBelongsTo,
  shouldGenerateDebrief,
} from "../convex/ems/guards.ts";
import {
  buildDebriefInstructions,
  buildResumeContext,
  buildSessionInstructions,
  CHAT_MODE_PROMPT,
  EMS_FACILITATOR_PROMPT,
  FACILITATOR_PROMPT_VERSION,
} from "../convex/ems/prompts.ts";
import { FACILITATOR_GUIDES } from "../convex/ems/assessmentGuides.ts";
import {
  getScenario,
  getScenarioByCallKey,
  listCalls,
  listScenarios,
} from "../convex/ems/scenarios/registry.ts";
import { selectScenario } from "../convex/ems/scenarios/select.ts";
import { publicDispatch } from "../convex/ems/scenarios/types.ts";
import { validateScenario } from "../convex/ems/scenarios/validate.ts";
import { simulationContext } from "../convex/ems/simulationContext.ts";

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

test("simulation context keeps clinical facts and drops the answer key", () => {
  const context = simulationContext(asthma);
  const serialized = JSON.stringify(context);
  assert.equal(context.initialStateId, "initial");
  assert.equal(context.patientStates.initial?.pulse, 126);
  assert.equal(context.patientStates.initial?.spo2, 93);
  assert.equal(context.patientStates.initial?.oxygenDelivery, "Room air");
  assert.equal(context.patientStates.improving?.spo2, 96);
  assert.equal(
    context.patientStates.improving?.oxygenDelivery,
    "Non-rebreather mask",
  );
  assert.equal(
    context.primaryAssessment.circulation.capillaryRefill,
    "Delayed",
  );
  assert.equal(context.orientation.time, "Answers correctly");
  assert.equal(context.orientation.event, "I can't breathe");
  assert.deepEqual(context.stateTransitions[0]?.requiredActions, [
    "administer_oxygen",
  ]);
  assert.equal(context.stateTransitions[0]?.trigger, "reassessment");
  assert.equal(context.stateTransitions[0]?.authoredAssumption, true);
  assert.equal(
    context.expectedInterventions.find(
      (item) => item.id === "administer_oxygen",
    )?.sourceParameters?.flowRateLpm,
    15,
  );
  assert.equal("evaluation" in context, false);
  assert.equal("radioReport" in context, false);
  assert.equal("title" in context, false);
  assert.equal("id" in context, false);
  assert.equal(serialized.toLowerCase().includes("asthma"), false);
  assert.equal(serialized.includes(asthma.title), false);
  assert.equal(serialized.includes("expectedFieldImpression"), false);
  assert.equal(serialized.includes("Patient age and sex"), false);
  assert.equal(
    serialized.includes(asthma.evaluation.expectedFieldImpression),
    false,
  );
});

test("pulmonary embolism call validates without leaking its diagnosis", () => {
  const embolism = validateScenario(
    JSON.parse(
      readFileSync(
        new URL(
          "../convex/ems/scenarios/medical/respiratory/pulmonary-embolism-001.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  );
  assert.equal(embolism.patient.name, null);
  assert.equal(embolism.history.informant, "The patient's wife");
  assert.equal(embolism.patientStates.initial?.spo2, 85);
  assert.equal(embolism.patientStates.after_ventilation?.spo2, 83);
  const serialized = JSON.stringify(simulationContext(embolism)).toLowerCase();
  assert.equal(serialized.includes("embolism"), false);
  assert.equal(serialized.includes("pulmonary"), false);
  assert.match(serialized, /prostate surgery 4 days ago/);
  assert.match(serialized, /10 per minute with bvm/);
  const dispatch = JSON.stringify(publicDispatch(embolism)).toLowerCase();
  assert.equal(dispatch.includes("embolism"), false);
  assert.equal(
    publicDispatch(embolism).message,
    "You're dispatched to a private residence for an unconscious 53-year-old male.",
  );
});

test("fall trauma call validates with regional findings and no diagnosis", () => {
  const fall = validateScenario(
    JSON.parse(
      readFileSync(
        new URL(
          "../convex/ems/scenarios/trauma/fall/neurogenic-shock-001.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  );
  assert.equal(fall.assessmentType, "trauma");
  assert.equal(fall.secondaryAssessment.regions?.neck, "Step-off");
  assert.equal(fall.patientStates.after_ventilation?.pulse, 54);
  const serialized = JSON.stringify(simulationContext(fall)).toLowerCase();
  assert.equal(serialized.includes("neurogenic"), false);
  assert.equal(serialized.includes(fall.title.toLowerCase()), false);

  const instructions = buildSessionInstructions(fall);
  assert.equal(instructions.includes(FACILITATOR_GUIDES.trauma), true);
  assert.equal(instructions.includes(FACILITATOR_GUIDES.medical), false);
  assert.match(instructions, /secondaryAssessment\.regions/);
  assert.match(instructions, /X-A-B-C-D-E/);
  assert.equal(instructions.toLowerCase().includes("neurogenic"), false);

  const debrief = buildDebriefInstructions(fall);
  assert.match(debrief, /Trauma assessment grading/);
  assert.match(debrief, /DCAP-BLS-TIC/);
  assert.doesNotMatch(debrief, /Medical assessment grading/);
});

test("every registered call keeps its diagnosis out of the live context", () => {
  const hidden: Record<string, string[]> = {
    "asthma-001": ["asthma"],
    "pulmonary-embolism-001": ["embolism"],
    "tuberculosis-001": ["tuberculosis"],
    "left-heart-failure-001": ["heart failure", "pulmonary edema"],
    "asthma-002": ["asthma attack"],
    "asthma-003": ["expired inhaler"],
    "pneumonia-001": ["pneumonia"],
    "acute-mi-001": ["angina", "myocardial"],
    "right-heart-failure-001": ["angina", "heart failure", "right-sided"],
    "hyperventilation-001": ["hyperventilation", "anxiety attack"],
    "gi-bleed-001": ["diverticulitis", "gi bleed"],
    "mallory-weiss-001": ["mallory", "weiss"],
    "appendicitis-001": ["appendicitis"],
    "cholecystitis-001": ["cholecystitis", "gallbladder"],
    "flu-001": ["flu-like", "influenza"],
    "opioid-overdose-001": ["opioid", "overdose"],
    "ectopic-pregnancy-001": ["ectopic"],
    "ectopic-pregnancy-002": ["ectopic", "gynecological"],
    "preeclampsia-001": ["preeclampsia", "eclampsia"],
    "stroke-001": ["cva"],
    "tia-001": ["transient ischemic"],
    "seizure-001": ["status epilepticus"],
    "hypoglycemia-elder-abuse-001": ["abuse", "hypoglyc"],
    "dka-001": ["ketoacidosis", "dka", "kussmaul"],
    "dka-002": ["ketoacidosis", "dka"],
    "hypoglycemia-001": ["hypoglyc"],
    "febrile-seizure-001": ["febrile"],
    "neurogenic-shock-001": ["neurogenic"],
    "traumatic-asphyxia-001": ["asphyxia"],
    "auto-vs-ped-001": ["pneumothorax", "hypovolemic"],
    "cardiac-tamponade-001": ["tamponade", "beck"],
    "pneumothorax-001": ["pneumothorax", "rib fracture"],
    "crush-injury-001": ["pneumothorax", "crush injury"],
    "gunshot-chest-001": ["pneumothorax"],
    "fall-hemorrhage-001": ["hypovolemic", "hemorrhage"],
    "head-trauma-horse-001": ["head injury", "head trauma"],
    "burn-fall-001": ["airway compromise", "inhalation"],
  };
  for (const scenario of listScenarios()) {
    const context = JSON.stringify(simulationContext(scenario)).toLowerCase();
    const dispatch = JSON.stringify(publicDispatch(scenario)).toLowerCase();
    assert.equal(context.includes(scenario.title.toLowerCase()), false);
    for (const word of hidden[scenario.id] ?? []) {
      assert.equal(context.includes(word), false, `${scenario.id}: ${word}`);
      assert.equal(dispatch.includes(word), false, `${scenario.id}: ${word}`);
    }
  }
  assert.equal(Object.keys(hidden).length, listScenarios().length);
});

test("heart failure improves only after CPAP, not oxygen alone", () => {
  const chf = getScenario("left-heart-failure-001");
  assert.deepEqual(chf?.stateTransitions[0]?.requiredActions, ["cpap"]);
  assert.equal(chf?.patientStates.initial?.spo2, 89);
  assert.equal(chf?.patientStates.after_cpap?.spo2, 94);
});

test("call keys are stable and do not expose scenario ids", () => {
  const calls = listCalls();
  assert.equal(calls.length, 37);
  assert.equal(
    calls.filter((call) => call.assessmentType === "trauma").length,
    10,
  );
  for (const call of calls) {
    assert.match(call.key, /^call-[0-9a-f]{8}$/);
    assert.equal(getScenarioByCallKey(call.key) !== null, true);
    const serialized = JSON.stringify(call).toLowerCase();
    assert.equal(serialized.includes("asthma"), false);
    assert.equal(serialized.includes("embolism"), false);
    assert.equal(serialized.includes("neurogenic"), false);
  }
  assert.equal(new Set(calls.map((call) => call.key)).size, calls.length);
  assert.equal(getScenarioByCallKey("call-00000000"), null);
});

test("session instructions are the versioned prompt plus that context, once", () => {
  const instructions = buildSessionInstructions(asthma);
  const context = JSON.stringify(simulationContext(asthma));
  assert.equal(FACILITATOR_PROMPT_VERSION, 14);
  assert.match(instructions, /Blood glucose is not part of a full set/);
  assert.match(instructions, /history\.additional/);
  assert.match(
    instructions,
    /If patient\.name is null, say "He answers correctly\."/,
  );
  assert.match(instructions, /only if the student asks/);
  assert.equal(instructions.includes(FACILITATOR_GUIDES.medical), true);
  assert.equal(instructions.includes(FACILITATOR_GUIDES.trauma), false);
  assert.match(instructions, /No coaching/);
  assert.match(instructions, /Never name a treatment, intervention, or device/);
  assert.match(instructions, /Never tell them what to check next/);
  assert.match(instructions, /Findings carry forward/);
  assert.match(instructions, /"He's still unresponsive\."/);
  assert.match(instructions, /Never say an update is not provided/);
  assert.match(instructions, /history\.informant is set/);
  assert.match(instructions, /"No response", say the patient does not respond/);
  assert.match(instructions, /"He says his name is Sam\."/);
  assert.match(instructions, /Never answer in the first person as the patient/);
  assert.match(instructions, /Do not state mental status, AVPU/);
  assert.match(instructions, /At scene arrival, "What do I see\?"/);
  assert.match(instructions, /You're loaded in the ambulance/);
  assert.match(instructions, /Never describe the student in the third person/);
  assert.match(instructions, /"Sam answers correctly\."/);
  assert.equal(instructions.startsWith(EMS_FACILITATOR_PROMPT), true);
  assert.equal(instructions.includes("# Scenario Data"), true);
  assert.equal(instructions.includes(context), true);
  assert.equal(
    instructions.indexOf(context),
    instructions.lastIndexOf(context),
  );
  assert.equal(instructions.toLowerCase().includes("asthma"), false);
  assert.match(instructions, /only dispatch\.message/);
  assert.match(instructions, /full set of vital signs/);
  assert.match(instructions, /specific signs, give only those/);
  assert.match(instructions, /Do not add findings they have not asked for/);
  assert.match(instructions, /not performing it/);
  assert.match(instructions, /asked for vital signs again/);
  assert.match(instructions, /sourceParameters/);
  assert.match(instructions, /Do not call a tool/);
  assert.match(
    instructions,
    /additionalResourcesExpected is not a scene finding/,
  );
  assert.doesNotMatch(instructions, /expectedFieldImpression/);
});

test("dispatch shown to the student does not name the diagnosis", () => {
  const dispatch = publicDispatch(asthma);
  const serialized = JSON.stringify(dispatch).toLowerCase();
  assert.equal(dispatch.chiefComplaint, "Difficulty breathing");
  assert.equal(serialized.includes("asthma"), false);
  assert.equal(serialized.includes(asthma.title.toLowerCase()), false);
});

test("a restored call continues from the transcript instead of resetting", () => {
  const resume = buildResumeContext([
    { speaker: "student", content: "I am applying oxygen by non-rebreather." },
    { speaker: "facilitator", content: "Okay." },
  ]);
  assert.match(resume, /Do not repeat the dispatch/);
  assert.match(resume, /applying oxygen/);
  assert.equal(resume.includes(asthma.title), false);
});

test("debrief receives the full scenario and the transcript, not a live grade", () => {
  const request = buildDebriefRequest({
    scenario: asthma,
    transcript: [
      {
        speaker: "student",
        content: "I'll get a full set of vitals.",
        interrupted: false,
      },
      {
        speaker: "facilitator",
        content: "Blood pressure is 148 over 88.",
        interrupted: true,
      },
    ],
    events: [],
    engine: null,
    transcriptIncomplete: true,
  });
  assert.match(request.input, /I'll get a full set of vitals/);
  assert.match(request.input, /interrupted":true/);
  assert.match(request.input, /asthma-001/);
  assert.match(request.input, /expectedFieldImpression/);
  assert.match(request.input, /Patient age and sex/);
  assert.match(request.instructions, /educational estimate/i);
  assert.match(request.instructions, /only considered/i);
  assert.match(request.instructions, /authoredAssumption/);
  assert.match(request.instructions, /Medical assessment grading/);
  assert.doesNotMatch(request.instructions, /Trauma assessment grading/);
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

test("chat calls add the text-mode rules and keep the shared prompt", () => {
  const asthma = getScenario("asthma-001");
  assert.ok(asthma);
  const voice = buildSessionInstructions(asthma);
  const chat = buildSessionInstructions(asthma, "chat");
  assert.equal(voice.includes(CHAT_MODE_PROMPT), false);
  assert.equal(chat.includes(CHAT_MODE_PROMPT), true);
  assert.equal(chat.includes(EMS_FACILITATOR_PROMPT), true);
  assert.equal(chat.includes(FACILITATOR_GUIDES.medical), true);
  assert.equal(chat.toLowerCase().includes("asthma"), false);
});

test("chat usage reads cached tokens from the Responses API shape", () => {
  const usage = parseTextUsage({
    input_tokens: 10_000,
    input_tokens_details: { cached_tokens: 9_000 },
    output_tokens: 40,
  });
  assert.equal(usage?.cachedTextTokens, 9_000);
  assert.ok(usage);
  const cost = estimateChatCost(usage);
  assert.ok(cost > 0 && cost < 0.002);
});

test("chat debriefs do not mention audio transcription", () => {
  const debrief = {
    evaluationLimitations: [],
  } as unknown as EMSDebrief;
  const chat = withEvaluationLimits(debrief, {
    transcriptIncomplete: false,
    mode: "chat",
  });
  const voice = withEvaluationLimits(debrief, { transcriptIncomplete: false });
  assert.equal(
    chat.evaluationLimitations.some((note) => note.includes("audio")),
    false,
  );
  assert.equal(
    voice.evaluationLimitations.some((note) => note.includes("audio")),
    true,
  );
});
