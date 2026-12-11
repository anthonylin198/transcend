"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, useMutation, useQuery } from "@transcend/convex";

const DIFFICULTY_LABEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const GROUPS = [
  { type: "medical", label: "Medical" },
  { type: "trauma", label: "Trauma" },
] as const;

type CallMode = "voice" | "chat";

const MODES: { value: CallMode; label: string; detail: string }[] = [
  { value: "voice", label: "Voice", detail: "Talk it through out loud." },
  { value: "chat", label: "Chat", detail: "Type instead. Much cheaper." },
];

type Filter = "all" | (typeof GROUPS)[number]["type"];

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  ...GROUPS.map((group) => ({ value: group.type, label: group.label })),
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function CallSetup() {
  const router = useRouter();
  const calls = useQuery(api.ems.sessions.calls, {});
  const start = useMutation(api.ems.sessions.start);
  const [filter, setFilter] = useState<Filter>("all");
  const [mode, setMode] = useState<CallMode>("voice");
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<"selected" | "random" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible =
    calls?.filter(
      (call) => filter === "all" || call.assessmentType === filter,
    ) ?? [];
  const selectedCall = calls?.find((call) => call.key === selected) ?? null;
  const filterLabel = FILTERS.find((item) => item.value === filter)?.label;

  const startCall = async (callKey: string, kind: "selected" | "random") => {
    if (pending) return;
    setPending(kind);
    setError(null);
    try {
      const result = await start({ categories: [], callKey, mode });
      if (result.kind === "empty") {
        setPending(null);
        setError("That call is not available.");
        return;
      }
      router.push(`/calls/${result.sessionId}`);
    } catch (startError) {
      setPending(null);
      setError(
        startError instanceof Error
          ? startError.message
          : "The call could not be started.",
      );
    }
  };

  const startRandom = () => {
    if (visible.length === 0) return;
    void startCall(pickRandom(visible).key, "random");
  };

  if (calls === undefined) {
    return <p className="mt-8 text-sm text-zinc-500">Loading calls...</p>;
  }
  if (calls.length === 0) {
    return (
      <p className="mt-8 text-sm text-zinc-500">No calls are available yet.</p>
    );
  }

  return (
    <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="min-w-0">
        <div className="flex items-center gap-1 rounded-lg border border-zinc-800 p-1">
          {FILTERS.map((item) => {
            const count =
              item.value === "all"
                ? calls.length
                : calls.filter((call) => call.assessmentType === item.value)
                    .length;
            const active = filter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.value)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm transition ${
                  active
                    ? "bg-white/[0.08] text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {item.label}{" "}
                <span className="text-xs text-zinc-500">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 h-[28rem] overflow-y-auto rounded-xl border border-zinc-800">
          {GROUPS.map((group) => {
            const groupCalls = visible.filter(
              (call) => call.assessmentType === group.type,
            );
            if (groupCalls.length === 0) return null;
            return (
              <div key={group.type}>
                {filter === "all" ? (
                  <h3 className="sticky top-0 border-b border-zinc-800 bg-zinc-950 px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">
                    {group.label}
                  </h3>
                ) : null}
                {groupCalls.map((call) => {
                  const active = call.key === selected;
                  return (
                    <button
                      key={call.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelected(call.key)}
                      className={`block w-full border-b border-zinc-900 px-4 py-2.5 text-left transition last:border-b-0 ${
                        active ? "bg-white/[0.07]" : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p
                          className={`truncate text-sm font-medium ${
                            active ? "text-white" : "text-zinc-200"
                          }`}
                        >
                          {call.chiefComplaint}
                        </p>
                        <span className="shrink-0 text-[11px] text-zinc-500">
                          {DIFFICULTY_LABEL[call.difficulty] ?? call.difficulty}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {call.location} · {call.demographic}
                      </p>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>

      <aside className="flex flex-col gap-3 md:sticky md:top-6 md:self-start">
        <div className="rounded-xl border border-zinc-800 p-4">
          {selectedCall ? (
            <>
              <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">
                {selectedCall.assessmentType === "trauma"
                  ? "Trauma"
                  : "Medical"}{" "}
                ·{" "}
                {DIFFICULTY_LABEL[selectedCall.difficulty] ??
                  selectedCall.difficulty}
              </p>
              <p className="mt-2 text-sm font-medium text-white">
                {selectedCall.chiefComplaint}
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                {selectedCall.location} · {selectedCall.demographic}
              </p>
            </>
          ) : (
            <p className="text-sm text-zinc-500">
              Select a call from the list, or start a random one.
            </p>
          )}
        </div>

        <div>
          <div
            role="radiogroup"
            aria-label="Call mode"
            className="flex gap-1 rounded-lg border border-zinc-800 p-1"
          >
            {MODES.map((item) => {
              const active = mode === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(item.value)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-sm transition ${
                    active
                      ? "bg-white/[0.08] text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-zinc-500">
            {MODES.find((item) => item.value === mode)?.detail}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            selectedCall && void startCall(selectedCall.key, "selected")
          }
          disabled={!selectedCall || pending !== null}
          className="w-full rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          {pending === "selected" ? "Starting..." : "Start selected call"}
        </button>
        <button
          type="button"
          onClick={startRandom}
          disabled={visible.length === 0 || pending !== null}
          className="w-full rounded-lg border border-zinc-700 px-3 py-2.5 text-sm font-semibold text-white transition hover:border-zinc-500 disabled:cursor-not-allowed disabled:text-zinc-600"
        >
          {pending === "random"
            ? "Starting..."
            : filter === "all"
              ? "Start random call"
              : `Start random ${filterLabel?.toLowerCase()} call`}
        </button>

        {error ? <p className="text-sm text-zinc-300">{error}</p> : null}
        <p className="text-xs leading-5 text-zinc-600">
          You only see what dispatch would tell you. Simulated training.{" "}
          {mode === "chat"
            ? "Your messages are processed by AI and saved for your debrief."
            : "Your voice is processed by AI and the transcript is saved for your debrief."}
        </p>
      </aside>
    </div>
  );
}
