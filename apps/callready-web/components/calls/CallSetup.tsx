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

export function CallSetup() {
  const router = useRouter();
  const calls = useQuery(api.ems.sessions.calls, {});
  const start = useMutation(api.ems.sessions.start);
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = picked ?? calls?.[0]?.key ?? null;

  const startCall = async () => {
    if (pending || !selected) return;
    setPending(true);
    setError(null);
    try {
      const result = await start({ categories: [], callKey: selected });
      if (result.kind === "empty") {
        setPending(false);
        setError("That call is not available.");
        return;
      }
      router.push(`/calls/${result.sessionId}`);
    } catch (startError) {
      setPending(false);
      setError(
        startError instanceof Error
          ? startError.message
          : "The call could not be started.",
      );
    }
  };

  return (
    <div className="mt-8">
      <h2 className="text-sm font-medium text-zinc-200">Calls</h2>
      <p className="mt-1 text-sm text-zinc-500">
        You only see what dispatch would tell you.
      </p>

      <div className="mt-4 space-y-6">
        {calls === undefined ? (
          <p className="text-sm text-zinc-500">Loading calls...</p>
        ) : calls.length === 0 ? (
          <p className="text-sm text-zinc-500">No calls are available yet.</p>
        ) : (
          GROUPS.map((group) => {
            const groupCalls = calls.filter(
              (call) => call.assessmentType === group.type,
            );
            if (groupCalls.length === 0) return null;
            return (
              <section key={group.type}>
                <h3 className="text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">
                  {group.label}
                </h3>
                <div className="mt-2 space-y-2">
                  {groupCalls.map((call) => {
                    const active = call.key === selected;
                    return (
                      <button
                        key={call.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPicked(call.key)}
                        className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                          active
                            ? "border-white bg-white/[0.06]"
                            : "border-zinc-800 hover:border-zinc-600"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-medium text-white">
                            {call.chiefComplaint}
                          </p>
                          <span className="text-[11px] text-zinc-500">
                            {DIFFICULTY_LABEL[call.difficulty] ??
                              call.difficulty}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-zinc-400">
                          {call.location} · {call.demographic}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>

      {error ? <p className="mt-6 text-sm text-zinc-300">{error}</p> : null}
      <button
        type="button"
        onClick={() => void startCall()}
        disabled={!selected || pending}
        className="mt-8 w-full rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
      >
        {pending ? "Starting..." : "Start call"}
      </button>
      <p className="mt-4 text-xs leading-5 text-zinc-600">
        Simulated training. Your voice is processed by AI and the transcript is
        saved for your debrief.
      </p>
    </div>
  );
}
