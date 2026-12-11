export type DebriefItem = {
  label: string;
  status: string;
  feedback: string;
  evidence: string;
};

export type EMSDebriefView = {
  overallScore: number | null;
  overallSummary: string;
  criticalOmissions: { title: string; explanation: string; evidence: string }[];
  categories: {
    id: string;
    name: string;
    score: number | null;
    summary: string;
    items: DebriefItem[];
  }[];
  strengths: { title: string; explanation: string }[];
  improvements: {
    title: string;
    explanation: string;
    recommendedAction: string;
    priority: string;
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

export function isDebrief(value: unknown): value is EMSDebriefView {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.overallSummary === "string" &&
    Array.isArray(record.categories)
  );
}

export function formatElapsed(startedAt: number, now: number): string {
  const total = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return hours > 0 ? `${hours}:${clock}` : clock;
}

export function formatCallNumber(value: number): string {
  return `#${String(value).padStart(4, "0")}`;
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0.00";
  if (value > 0 && value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}
