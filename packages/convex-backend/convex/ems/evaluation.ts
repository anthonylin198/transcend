import type { Scenario } from "./scenarios/types";
import { buildDebriefInstructions } from "./prompts";
import type { CallMode } from "./config";

export const RUBRIC_VERSION = 1;

export const RUBRIC = [
  { id: "scene", name: "Scene size-up and safety", weight: 8 },
  { id: "primary", name: "Primary assessment", weight: 14 },
  { id: "mental", name: "Mental status", weight: 8 },
  { id: "priority", name: "Patient priority", weight: 10 },
  { id: "history", name: "History taking", weight: 12 },
  { id: "secondary", name: "Secondary assessment", weight: 8 },
  { id: "reasoning", name: "Clinical reasoning", weight: 10 },
  { id: "interventions", name: "Interventions", weight: 12 },
  { id: "transport", name: "Transport decisions", weight: 8 },
  { id: "reassessment", name: "Reassessment", weight: 6 },
  { id: "radio", name: "Radio report", weight: 8 },
  { id: "communication", name: "Patient communication", weight: 6 },
] as const;

export type CategoryId = (typeof RUBRIC)[number]["id"];

export type ItemStatus =
  | "completed"
  | "partial"
  | "missed"
  | "incorrect"
  | "not_applicable"
  | "uncertain";

export type EMSDebrief = {
  overallScore: number | null;
  overallSummary: string;
  criticalOmissions: { title: string; explanation: string; evidence: string }[];
  categories: {
    id: CategoryId;
    name: string;
    score: number | null;
    summary: string;
    items: {
      label: string;
      status: ItemStatus;
      feedback: string;
      evidence: string;
    }[];
  }[];
  strengths: { title: string; explanation: string }[];
  improvements: {
    title: string;
    explanation: string;
    recommendedAction: string;
    priority: "high" | "medium" | "low";
  }[];
  radioReport: {
    summary: string;
    completedElements: string[];
    missingElements: string[];
    inaccurateElements: string[];
    exampleImprovedReport: string;
  };
  clinicalReasoning: {
    summary: string;
    fieldImpression: string;
    feedback: string;
  };
  recommendedStudyTopics: string[];
  evaluationLimitations: string[];
};

const ITEM_STATUS = new Set<ItemStatus>([
  "completed",
  "partial",
  "missed",
  "incorrect",
  "not_applicable",
  "uncertain",
]);

const POINTS: Record<string, number> = {
  completed: 1,
  partial: 0.5,
  missed: 0,
  incorrect: 0,
};

const stringSchema = { type: "string" };
const stringArraySchema = { type: "array", items: { type: "string" } };

export const DEBRIEF_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    overallScore: { anyOf: [{ type: "number" }, { type: "null" }] },
    overallSummary: stringSchema,
    criticalOmissions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: stringSchema,
          explanation: stringSchema,
          evidence: stringSchema,
        },
        required: ["title", "explanation", "evidence"],
      },
    },
    categories: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          id: { type: "string", enum: RUBRIC.map((item) => item.id) },
          name: stringSchema,
          score: { anyOf: [{ type: "number" }, { type: "null" }] },
          summary: stringSchema,
          items: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                label: stringSchema,
                status: { type: "string", enum: [...ITEM_STATUS] },
                feedback: stringSchema,
                evidence: stringSchema,
              },
              required: ["label", "status", "feedback", "evidence"],
            },
          },
        },
        required: ["id", "name", "score", "summary", "items"],
      },
    },
    strengths: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { title: stringSchema, explanation: stringSchema },
        required: ["title", "explanation"],
      },
    },
    improvements: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: stringSchema,
          explanation: stringSchema,
          recommendedAction: stringSchema,
          priority: { type: "string", enum: ["high", "medium", "low"] },
        },
        required: ["title", "explanation", "recommendedAction", "priority"],
      },
    },
    radioReport: {
      type: "object",
      additionalProperties: false,
      properties: {
        summary: stringSchema,
        completedElements: stringArraySchema,
        missingElements: stringArraySchema,
        inaccurateElements: stringArraySchema,
        exampleImprovedReport: stringSchema,
      },
      required: [
        "summary",
        "completedElements",
        "missingElements",
        "inaccurateElements",
        "exampleImprovedReport",
      ],
    },
    clinicalReasoning: {
      type: "object",
      additionalProperties: false,
      properties: {
        summary: stringSchema,
        fieldImpression: stringSchema,
        feedback: stringSchema,
      },
      required: ["summary", "fieldImpression", "feedback"],
    },
    recommendedStudyTopics: stringArraySchema,
    evaluationLimitations: stringArraySchema,
  },
  required: [
    "overallScore",
    "overallSummary",
    "criticalOmissions",
    "categories",
    "strengths",
    "improvements",
    "radioReport",
    "clinicalReasoning",
    "recommendedStudyTopics",
    "evaluationLimitations",
  ],
} as const;

export class DebriefValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DebriefValidationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, path: string): string {
  if (typeof value !== "string") {
    throw new DebriefValidationError(`${path} must be a string`);
  }
  return value.trim().slice(0, 2000);
}

function strList(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) {
    throw new DebriefValidationError(`${path} must be an array`);
  }
  return value
    .slice(0, 20)
    .map((item, index) => str(item, `${path}[${index}]`));
}

export function validateDebrief(input: unknown): EMSDebrief {
  if (!isRecord(input))
    throw new DebriefValidationError("Debrief must be an object");
  if (!Array.isArray(input.categories)) {
    throw new DebriefValidationError("categories must be an array");
  }
  const seen = new Set<string>();
  const categories = input.categories.map((entry, index) => {
    if (!isRecord(entry))
      throw new DebriefValidationError(`categories[${index}] is invalid`);
    const id = String(entry.id);
    const meta = RUBRIC.find((item) => item.id === id);
    if (!meta) throw new DebriefValidationError(`Unknown category ${id}`);
    if (seen.has(id))
      throw new DebriefValidationError(`Duplicate category ${id}`);
    seen.add(id);
    if (!Array.isArray(entry.items)) {
      throw new DebriefValidationError(
        `categories[${index}].items must be an array`,
      );
    }
    const items = entry.items.slice(0, 20).map((item, itemIndex) => {
      if (!isRecord(item)) {
        throw new DebriefValidationError(`item ${itemIndex} is invalid`);
      }
      const status = String(item.status);
      if (!ITEM_STATUS.has(status as ItemStatus)) {
        throw new DebriefValidationError(`invalid item status ${status}`);
      }
      return {
        label: str(item.label, "label"),
        status: status as ItemStatus,
        feedback: str(item.feedback ?? "", "feedback"),
        evidence: str(item.evidence ?? "", "evidence"),
      };
    });
    return {
      id: meta.id,
      name: meta.name,
      score: null,
      summary: str(entry.summary, "summary"),
      items,
    };
  });
  if (seen.size !== RUBRIC.length) {
    throw new DebriefValidationError("Every evaluation category is required");
  }
  const ordered = RUBRIC.map(
    (meta) => categories.find((item) => item.id === meta.id)!,
  );
  if (
    !Array.isArray(input.criticalOmissions) ||
    !Array.isArray(input.strengths)
  ) {
    throw new DebriefValidationError("Missing debrief lists");
  }
  if (!Array.isArray(input.improvements) || !isRecord(input.radioReport)) {
    throw new DebriefValidationError("Missing radio report or improvements");
  }
  if (!isRecord(input.clinicalReasoning)) {
    throw new DebriefValidationError("Missing clinical reasoning");
  }
  const radio = input.radioReport;
  const reasoning = input.clinicalReasoning;
  const debrief: EMSDebrief = {
    overallScore: null,
    overallSummary: str(input.overallSummary, "overallSummary"),
    criticalOmissions: input.criticalOmissions
      .slice(0, 8)
      .map((entry, index) => {
        if (!isRecord(entry))
          throw new DebriefValidationError(`omission ${index} is invalid`);
        return {
          title: str(entry.title, "title"),
          explanation: str(entry.explanation, "explanation"),
          evidence: str(entry.evidence ?? "", "evidence"),
        };
      }),
    categories: ordered,
    strengths: input.strengths.slice(0, 6).map((entry, index) => {
      if (!isRecord(entry))
        throw new DebriefValidationError(`strength ${index} is invalid`);
      return {
        title: str(entry.title, "title"),
        explanation: str(entry.explanation, "explanation"),
      };
    }),
    improvements: input.improvements.slice(0, 8).map((entry, index) => {
      if (!isRecord(entry))
        throw new DebriefValidationError(`improvement ${index} is invalid`);
      const priority = entry.priority;
      if (priority !== "high" && priority !== "medium" && priority !== "low") {
        throw new DebriefValidationError("invalid improvement priority");
      }
      return {
        title: str(entry.title, "title"),
        explanation: str(entry.explanation, "explanation"),
        recommendedAction: str(entry.recommendedAction, "recommendedAction"),
        priority,
      };
    }),
    radioReport: {
      summary: str(radio.summary, "radio.summary"),
      completedElements: strList(radio.completedElements, "completedElements"),
      missingElements: strList(radio.missingElements, "missingElements"),
      inaccurateElements: strList(
        radio.inaccurateElements,
        "inaccurateElements",
      ),
      exampleImprovedReport: str(
        radio.exampleImprovedReport,
        "exampleImprovedReport",
      ),
    },
    clinicalReasoning: {
      summary: str(reasoning.summary, "reasoning.summary"),
      fieldImpression: str(reasoning.fieldImpression, "fieldImpression"),
      feedback: str(reasoning.feedback, "feedback"),
    },
    recommendedStudyTopics: strList(
      input.recommendedStudyTopics,
      "recommendedStudyTopics",
    ),
    evaluationLimitations: strList(
      input.evaluationLimitations,
      "evaluationLimitations",
    ),
  };
  return applyRubric(debrief);
}

export function applyRubric(debrief: EMSDebrief): EMSDebrief {
  const categories = debrief.categories.map((category) => {
    const scored = category.items.filter((item) => item.status in POINTS);
    const score =
      scored.length === 0
        ? null
        : Math.round(
            (100 * scored.reduce((sum, item) => sum + POINTS[item.status], 0)) /
              scored.length,
          );
    return { ...category, score };
  });
  const weighted = categories.flatMap((category) => {
    if (category.score === null) return [];
    const weight = RUBRIC.find((item) => item.id === category.id)?.weight ?? 0;
    return [{ score: category.score, weight }];
  });
  const weightSum = weighted.reduce((sum, item) => sum + item.weight, 0);
  const overallScore =
    weightSum === 0
      ? null
      : Math.round(
          weighted.reduce((sum, item) => sum + item.score * item.weight, 0) /
            weightSum,
        );
  return { ...debrief, categories, overallScore };
}

export function withEvaluationLimits(
  debrief: EMSDebrief,
  options: { transcriptIncomplete: boolean; mode?: CallMode },
): EMSDebrief {
  const notes = [...debrief.evaluationLimitations];
  if (
    options.transcriptIncomplete &&
    !notes.some((note) => note.toLowerCase().includes("incomplete"))
  ) {
    notes.unshift(
      "Part of the transcript was still processing or incomplete when the call ended. Uncertain items may reflect that gap.",
    );
  }
  const boilerplate =
    "This score is an educational estimate for practice. It is not an NREMT score or a certification result.";
  if (!notes.includes(boilerplate)) notes.push(boilerplate);
  if (options.mode !== "chat") {
    const transcription =
      "The student's audio transcript is a separate transcription and can differ from what the realtime model understood.";
    if (!notes.includes(transcription)) notes.push(transcription);
  }
  return { ...debrief, evaluationLimitations: notes };
}

export function buildDebriefRequest(input: {
  scenario: Scenario;
  transcript: { speaker: string; content: string; interrupted: boolean }[];
  events: { eventType: string; summary: string }[];
  engine: unknown;
  transcriptIncomplete: boolean;
}): { instructions: string; input: string } {
  const payload = {
    scenario: input.scenario,
    transcript: input.transcript.map((message) => ({
      speaker: message.speaker,
      content: message.content,
      interrupted: message.interrupted,
    })),
    recordedEvents: input.events,
    simulationState: input.engine,
    transcriptLimitations: input.transcriptIncomplete
      ? ["Transcript was marked incomplete."]
      : [],
    scoring: RUBRIC.map((item) => ({
      id: item.id,
      name: item.name,
      weight: item.weight,
    })),
  };
  return {
    instructions: buildDebriefInstructions(input.scenario),
    input: JSON.stringify(payload),
  };
}
