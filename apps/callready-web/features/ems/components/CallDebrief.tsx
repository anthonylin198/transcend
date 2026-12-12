"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CallTranscript, type TranscriptEntry } from "./CallTranscript";
import { formatUsd, type EMSDebriefView } from "../types";

type ReviewView = "feedback" | "transcript";
type FeedbackPhase = "ready" | "pending" | "failed" | "abandoned";

export function CallDebrief(props: {
  diagnosis: string | null;
  phase: FeedbackPhase;
  debrief: EMSDebriefView | null;
  feedbackError: string | null;
  evaluating: boolean;
  onEvaluate: () => void;
  transcript: TranscriptEntry[];
  dispatch: string;
  usage: {
    estimatedCostUsd: number;
    realtimeCostUsd: number;
    transcriptionCostUsd: number;
    chatCostUsd: number;
    debriefCostUsd: number;
    mode: "voice" | "chat";
    inputTextTokens: number;
    outputTextTokens: number;
    inputAudioTokens: number;
    outputAudioTokens: number;
    cachedTextTokens: number;
    cachedAudioTokens: number;
    durationMs: number;
  } | null;
  retrying: boolean;
  onRetryScenario: () => void;
  canRetryEvaluation: boolean;
  onRetryDebrief: () => void;
}) {
  const score = props.debrief?.overallScore ?? null;
  const [view, setView] = useState<ReviewView>(
    props.phase === "ready" ? "feedback" : "transcript",
  );
  const page = useRef<HTMLDivElement>(null);
  const skipScroll = useRef(true);
  useEffect(() => {
    if (skipScroll.current) {
      skipScroll.current = false;
      return;
    }
    page.current?.scrollIntoView({ block: "start" });
  }, [view]);
  return (
    <div ref={page} className="mx-auto w-full max-w-2xl pt-8 pb-16">
      <Link
        href="/calls"
        className="text-sm text-zinc-500 transition hover:text-zinc-300"
      >
        EMS Calls
      </Link>
      <p className="mt-6 text-[11px] font-medium tracking-[0.16em] text-zinc-500">
        DEBRIEF
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
        {props.diagnosis ?? "Call complete"}
      </h1>
      <ReviewTabs
        view={view}
        pending={props.phase === "pending"}
        onChange={setView}
      />
      {view === "transcript" && props.phase === "pending" ? (
        <FeedbackProgress compact />
      ) : null}
      {view === "transcript" ? (
        <div
          role="tabpanel"
          id="call-review-transcript-panel"
          aria-labelledby="call-review-transcript"
        >
          <CallTranscript
            layout="review"
            dispatch={props.dispatch}
            entries={props.transcript}
          />
        </div>
      ) : props.phase === "ready" && props.debrief ? (
        <div
          role="tabpanel"
          id="call-review-feedback-panel"
          aria-labelledby="call-review-feedback"
        >
          <p className="mt-8 text-5xl font-semibold tracking-tight text-white">
            {score === null ? "—" : score}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Educational estimate. Not an NREMT score or a certification result.
          </p>
          <p className="mt-6 text-sm leading-6 text-zinc-300">
            {props.debrief.overallSummary}
          </p>

          <Section title="What you did well">
            <ItemList
              items={props.debrief.strengths.map((item) => ({
                title: item.title,
                body: item.explanation,
              }))}
              empty="No strengths were recorded."
            />
          </Section>

          <Section title="Critical omissions">
            <ItemList
              items={props.debrief.criticalOmissions.map((item) => ({
                title: item.title,
                body: item.explanation,
                evidence: item.evidence,
              }))}
              empty="No critical omissions were identified."
            />
          </Section>

          <Section title="Areas for improvement">
            <ItemList
              items={props.debrief.improvements.map((item) => ({
                title: item.title,
                body: `${item.explanation} ${item.recommendedAction}`,
                meta: item.priority,
              }))}
              empty="No specific improvements were listed."
            />
          </Section>

          <Section title="Clinical reasoning">
            <p className="text-sm leading-6 text-zinc-300">
              {props.debrief.clinicalReasoning.summary}
            </p>
            <p className="mt-3 text-sm text-zinc-400">
              Field impression:{" "}
              {props.debrief.clinicalReasoning.fieldImpression}
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              {props.debrief.clinicalReasoning.feedback}
            </p>
          </Section>

          <Section title="Categories">
            <div className="space-y-5">
              {props.debrief.categories.map((category) => (
                <div key={category.id}>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="text-sm font-medium text-white">
                      {category.name}
                    </h3>
                    <span className="text-sm text-zinc-400">
                      {category.score === null ? "Not scored" : category.score}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-zinc-400">
                    {category.summary}
                  </p>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-zinc-500">
                      Assessment checklist
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {category.items.map((item) => (
                        <li
                          key={item.label}
                          className="text-sm leading-6 text-zinc-300"
                        >
                          <span className="text-zinc-500">
                            {statusLabel(item.status)} ·{" "}
                          </span>
                          {item.label}
                          {item.feedback ? ` ${item.feedback}` : ""}
                          {item.evidence ? (
                            <span className="mt-1 block text-zinc-500">
                              “{item.evidence}”
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Radio report">
            <p className="text-sm leading-6 text-zinc-300">
              {props.debrief.radioReport.summary}
            </p>
            <p className="mt-3 text-sm text-zinc-400">
              Included:{" "}
              {listOrNone(props.debrief.radioReport.completedElements)}
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Missing: {listOrNone(props.debrief.radioReport.missingElements)}
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Inaccurate:{" "}
              {listOrNone(props.debrief.radioReport.inaccurateElements)}
            </p>
            <h3 className="mt-4 text-sm font-medium text-white">
              Example improved report
            </h3>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              {props.debrief.radioReport.exampleImprovedReport}
            </p>
          </Section>

          <Section title="Suggested study">
            <ul className="space-y-1 text-sm text-zinc-300">
              {props.debrief.recommendedStudyTopics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </Section>

          {props.debrief.evaluationLimitations.length > 0 ? (
            <Section title="Evaluation limits">
              <ul className="space-y-2 text-sm leading-6 text-zinc-400">
                {props.debrief.evaluationLimitations.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </Section>
          ) : null}

          <Section title="Estimated cost">
            {props.usage ? (
              <div className="text-sm leading-6 text-zinc-300">
                <p>{formatUsd(props.usage.estimatedCostUsd)} for this call</p>
                <p className="text-zinc-500">
                  {props.usage.mode === "chat" ? (
                    <>Chat {formatUsd(props.usage.chatCostUsd)}</>
                  ) : (
                    <>
                      Realtime {formatUsd(props.usage.realtimeCostUsd)} ·
                      Transcription{" "}
                      {formatUsd(props.usage.transcriptionCostUsd)}
                    </>
                  )}{" "}
                  · Evaluation {formatUsd(props.usage.debriefCostUsd)}
                </p>
                <p className="text-zinc-500">
                  Audio in {props.usage.inputAudioTokens.toLocaleString()} ·
                  Audio out {props.usage.outputAudioTokens.toLocaleString()} ·
                  Text in {props.usage.inputTextTokens.toLocaleString()} · Text
                  out {props.usage.outputTextTokens.toLocaleString()} · Cached{" "}
                  {(
                    props.usage.cachedTextTokens + props.usage.cachedAudioTokens
                  ).toLocaleString()}
                </p>
                <p className="text-zinc-500">
                  Token prices are estimates from the published rate card, not
                  an invoice. Call length was{" "}
                  {Math.max(1, Math.round(props.usage.durationMs / 1000))}{" "}
                  seconds and is not itself the price.
                </p>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">
                Usage has not been reported yet.
              </p>
            )}
          </Section>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="call-review-feedback-panel"
          aria-labelledby="call-review-feedback"
        >
          <FeedbackStatus phase={props.phase} error={props.feedbackError} />
        </div>
      )}

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <Link
          href="/calls"
          className="flex-1 rounded-lg border border-zinc-700 px-3 py-2.5 text-center text-sm text-zinc-200"
        >
          Back to EMS Calls
        </Link>
        <button
          type="button"
          onClick={props.onRetryScenario}
          disabled={props.retrying}
          className="flex-1 rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black disabled:opacity-60"
        >
          {props.retrying ? "Starting..." : "Retry this scenario"}
        </button>
      </div>
      {props.phase === "abandoned" ? (
        <button
          type="button"
          onClick={props.onEvaluate}
          disabled={props.evaluating}
          className="mt-4 w-full rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black disabled:opacity-60"
        >
          {props.evaluating
            ? "Starting evaluation..."
            : "Evaluate this attempt"}
        </button>
      ) : null}
      {props.canRetryEvaluation ? (
        <button
          type="button"
          onClick={props.onRetryDebrief}
          className="mt-4 text-sm text-zinc-400"
        >
          Try the evaluation again
        </button>
      ) : null}
    </div>
  );
}

function FeedbackProgress(props: { compact?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        props.compact
          ? "mt-5 flex items-center gap-2.5 text-sm text-zinc-400"
          : "mt-10 flex flex-col items-start gap-4"
      }
    >
      <span
        aria-hidden="true"
        className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-zinc-700 border-t-[#f2555a] motion-reduce:animate-none"
      />
      <span>
        <span className={props.compact ? "" : "block text-sm text-white"}>
          Writing your feedback
        </span>
        {props.compact ? null : (
          <span className="mt-1 block text-sm leading-6 text-zinc-400">
            This usually takes a minute. The transcript is ready to read.
          </span>
        )}
      </span>
    </div>
  );
}

function FeedbackStatus(props: { phase: FeedbackPhase; error: string | null }) {
  if (props.phase === "pending") {
    return <FeedbackProgress />;
  }
  if (props.phase === "abandoned") {
    return (
      <div className="mt-10">
        <p className="text-sm leading-6 text-zinc-300">
          This call was left before it was completed. You can still evaluate the
          attempt, or read the transcript.
        </p>
        {props.error ? (
          <p className="mt-4 text-sm text-zinc-300">{props.error}</p>
        ) : null}
      </div>
    );
  }
  return (
    <div className="mt-10">
      <p className="text-sm leading-6 text-zinc-300">
        {props.error ?? "The evaluation failed."}
      </p>
    </div>
  );
}

function ReviewTabs(props: {
  view: ReviewView;
  pending: boolean;
  onChange: (view: ReviewView) => void;
}) {
  const buttons = useRef<Partial<Record<ReviewView, HTMLButtonElement>>>({});
  const tabs: { id: ReviewView; label: string }[] = [
    { id: "feedback", label: "Feedback" },
    { id: "transcript", label: "Transcript" },
  ];
  return (
    <div
      role="tablist"
      aria-label="Call review"
      className="mt-8 grid grid-cols-2 rounded-xl bg-[#1a1a1e] p-1"
      onKeyDown={(event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const next = props.view === "feedback" ? "transcript" : "feedback";
        props.onChange(next);
        buttons.current[next]?.focus();
      }}
    >
      {tabs.map((tab) => {
        const selected = props.view === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`call-review-${tab.id}`}
            aria-selected={selected}
            aria-controls={`call-review-${tab.id}-panel`}
            tabIndex={selected ? 0 : -1}
            ref={(node) => {
              if (node) buttons.current[tab.id] = node;
            }}
            onClick={() => props.onChange(tab.id)}
            className={
              selected
                ? "rounded-lg bg-[#2a2a2e] py-2 text-sm font-medium text-white"
                : "rounded-lg py-2 text-sm text-zinc-500 transition hover:text-zinc-300"
            }
          >
            <span className="inline-flex items-center justify-center gap-2">
              {tab.label}
              {tab.id === "feedback" && props.pending ? (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f2555a] motion-reduce:animate-none"
                />
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Section(props: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-sm font-medium text-white">{props.title}</h2>
      <div className="mt-3">{props.children}</div>
    </section>
  );
}

function ItemList(props: {
  items: { title: string; body: string; evidence?: string; meta?: string }[];
  empty: string;
}) {
  if (props.items.length === 0) {
    return <p className="text-sm text-zinc-500">{props.empty}</p>;
  }
  return (
    <ul className="space-y-4">
      {props.items.map((item) => (
        <li key={item.title}>
          <p className="text-sm font-medium text-zinc-100">
            {item.title}
            {item.meta ? (
              <span className="ml-2 text-zinc-500">{item.meta}</span>
            ) : null}
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-400">{item.body}</p>
          {item.evidence ? (
            <p className="mt-1 text-sm text-zinc-500">“{item.evidence}”</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function listOrNone(values: string[]): string {
  return values.length > 0 ? values.join(", ") : "None noted";
}

function statusLabel(status: string): string {
  switch (status) {
    case "completed":
      return "Done";
    case "partial":
      return "Partial";
    case "missed":
      return "Missed";
    case "incorrect":
      return "Incorrect";
    case "uncertain":
      return "Uncertain";
    case "not_applicable":
      return "Not applicable";
    default:
      return status;
  }
}
