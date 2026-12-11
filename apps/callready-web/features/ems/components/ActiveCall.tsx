"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Id } from "@transcend/convex/convex/_generated/dataModel";
import { useAction } from "convex/react";
import { api, useMutation, useQuery } from "@transcend/convex";
import { CallDebrief } from "./CallDebrief";
import { CallHeader } from "./CallHeader";
import { CallTranscript } from "./CallTranscript";
import { ChatControls } from "./ChatControls";
import { CompleteCallDialog } from "./CompleteCallDialog";
import { VoiceControls } from "./VoiceControls";
import { useEMSRealtime } from "../hooks/useEMSRealtime";
import { mergeTranscript } from "../realtime/events";
import { isDebrief } from "../types";

const abandonTimers = new Map<string, number>();

export function ActiveCall(props: { sessionId: string }) {
  const sessionId = props.sessionId as Id<"emsSessions">;
  const router = useRouter();
  const session = useQuery(api.ems.sessions.get, { sessionId });
  const transcript = useQuery(api.ems.transcripts.list, { sessionId });
  const debrief = useQuery(api.ems.debrief.get, { sessionId });
  const usage = useQuery(api.ems.usage.summary, { sessionId });
  const append = useMutation(api.ems.transcripts.append);
  const complete = useMutation(api.ems.sessions.complete);
  const abandon = useMutation(api.ems.sessions.abandon);
  const retryScenario = useMutation(api.ems.sessions.retry);
  const retryDebrief = useMutation(api.ems.sessions.retryDebrief);
  const mint = useAction(api.ems.realtime.mint);
  const sendChat = useAction(api.ems.chat.send);
  const recordUsage = useMutation(api.ems.usage.record);
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [replying, setReplying] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const pending = abandonTimers.get(props.sessionId);
    if (pending) {
      window.clearTimeout(pending);
      abandonTimers.delete(props.sessionId);
    }
    return () => {
      if (finished.current) return;
      const id = props.sessionId;
      abandonTimers.set(
        id,
        window.setTimeout(() => {
          void abandon({ sessionId: id as Id<"emsSessions"> });
        }, 800),
      );
    };
  }, [abandon, props.sessionId]);

  const dispatchDelivered = (transcript ?? []).some(
    (message) => message.speaker === "facilitator",
  );
  const live = session?.status === "active" && !finishing;
  const chat = session?.mode === "chat";
  const voice = useEMSRealtime({
    enabled: live && session?.mode === "voice",
    sessionId: props.sessionId,
    dispatchDelivered,
    dispatchMessage: session?.dispatch.message ?? "",
    mint: async (delivered) => {
      const minted = await mint({ sessionId, dispatchDelivered: delivered });
      return {
        value: minted.value,
        mode: minted.mode === "resume" ? "resume" : "dispatch",
        resumeContext: minted.resumeContext,
      };
    },
    persist: (line) => {
      void append({
        sessionId,
        speaker: line.speaker,
        roleLabel: line.roleLabel,
        content: line.content,
        providerItemId: line.providerItemId,
        interrupted: line.interrupted,
        source: line.source,
      }).catch(() => undefined);
    },
    recordUsage: (item) => {
      void recordUsage({
        sessionId,
        kind: item.kind,
        model:
          item.kind === "transcription"
            ? "gpt-4o-mini-transcribe"
            : "gpt-realtime-2.1-mini",
        providerEventId: item.providerEventId,
        inputTextTokens: item.inputTextTokens,
        outputTextTokens: item.outputTextTokens,
        inputAudioTokens: item.inputAudioTokens,
        outputAudioTokens: item.outputAudioTokens,
        cachedTextTokens: item.cachedTextTokens,
        cachedAudioTokens: item.cachedAudioTokens,
      }).catch(() => undefined);
    },
  });

  const entries = useMemo(() => {
    const saved = (transcript ?? []).map((message) => ({
      providerItemId: message.providerItemId,
      speaker: message.speaker,
      roleLabel: message.roleLabel,
      content: message.content,
      interrupted: message.interrupted,
    }));
    return mergeTranscript(saved, voice.drafts)
      .map((message) => ({
        id: message.providerItemId,
        speaker: message.speaker,
        roleLabel: message.roleLabel,
        content: message.content,
        interrupted: message.interrupted,
      }))
      .filter((entry) => entry.roleLabel !== "Dispatch");
  }, [transcript, voice.drafts]);

  const replyToChat = async (content?: string) => {
    setReplying(true);
    setChatError(null);
    try {
      await sendChat({ sessionId, content });
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "The instructor did not reply.",
      );
    } finally {
      setReplying(false);
    }
  };

  const awaitingReply =
    chat && !replying && (transcript ?? []).at(-1)?.speaker === "student";

  const finish = async () => {
    setFinishing(true);
    setActionError(null);
    const drafts = chat ? [] : voice.flushDrafts();
    if (!chat) {
      voice.disconnect();
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
    }
    try {
      for (const line of drafts) {
        await append({
          sessionId,
          speaker: line.speaker,
          roleLabel: line.roleLabel,
          content: line.content,
          providerItemId: line.providerItemId,
          interrupted: line.interrupted,
          source: "flush",
        });
      }
      finished.current = true;
      await complete({
        sessionId,
        transcriptIncomplete: drafts.length > 0,
      });
      setConfirming(false);
    } catch (error) {
      finished.current = false;
      setActionError(
        error instanceof Error
          ? error.message
          : "The call could not be completed.",
      );
      setFinishing(false);
    }
  };

  if (session === undefined || transcript === undefined) {
    return <p className="pt-16 text-sm text-zinc-500">Loading call...</p>;
  }
  if (session === null) {
    return (
      <div className="pt-16">
        <p className="text-sm text-zinc-300">This call is unavailable.</p>
        <Link href="/calls" className="mt-4 inline-block text-sm text-zinc-500">
          Back to EMS Calls
        </Link>
      </div>
    );
  }

  if (
    session.status === "completed" &&
    debrief?.debrief &&
    isDebrief(debrief.debrief)
  ) {
    return (
      <CallDebrief
        diagnosis={session.diagnosisTitle}
        debrief={debrief.debrief}
        dispatch={session.dispatch.message}
        transcript={entries}
        usage={usage ?? null}
        retrying={retrying}
        canRetryEvaluation={false}
        onRetryDebrief={() => undefined}
        onRetryScenario={() => {
          setRetrying(true);
          void retryScenario({ sessionId })
            .then((result) => router.push(`/calls/${result.sessionId}`))
            .catch((error: unknown) => {
              setRetrying(false);
              setActionError(
                error instanceof Error
                  ? error.message
                  : "Could not start the scenario.",
              );
            });
        }}
      />
    );
  }

  if (session.status === "completed" || session.status === "abandoned") {
    return (
      <div className="mx-auto max-w-xl pt-16">
        <h1 className="text-2xl font-semibold text-white">
          {session.status === "completed"
            ? "Evaluating your call"
            : "Call left early"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          {session.status === "completed"
            ? "The live session is closed. The evaluation is being written from the transcript and the recorded actions."
            : "This call was left before it was completed. You can still evaluate the attempt."}
        </p>
        {debrief?.status === "failed" ? (
          <p className="mt-4 text-sm text-zinc-300">
            {debrief.error ?? "The evaluation failed."}
          </p>
        ) : null}
        {actionError ? (
          <p className="mt-4 text-sm text-zinc-300">{actionError}</p>
        ) : null}
        <div className="mt-6 flex flex-col gap-2">
          {session.status === "abandoned" ? (
            <button
              type="button"
              onClick={() => void finish()}
              className="rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black"
            >
              Evaluate this attempt
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void retryDebrief({ sessionId })}
            className="rounded-lg border border-zinc-700 px-3 py-2.5 text-sm text-zinc-200"
          >
            {debrief?.status === "failed" || session.debriefStatus === "failed"
              ? "Try the evaluation again"
              : "Check again"}
          </button>
          <Link href="/calls" className="text-sm text-zinc-500">
            Back to EMS Calls
          </Link>
        </div>
      </div>
    );
  }

  const connection = chat
    ? "Chat"
    : voice.inactive
      ? "Paused"
      : voice.phase === "error"
        ? "Offline"
        : voice.phase === "connecting"
          ? "Connecting"
          : "Live";

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#0e0e10] text-zinc-100">
      <div className="border-b border-[#1f1f23]">
        <div className="mx-auto w-full max-w-3xl px-5 py-4 sm:px-8">
          <CallHeader
            callNumber={session.callNumber}
            chiefComplaint={session.dispatch.chiefComplaint}
            location={session.dispatch.location}
            demographic={session.dispatch.demographic}
            startedAt={session.startedAt}
            now={now}
            connection={connection}
          />
        </div>
      </div>
      <CallTranscript
        dispatch={session.dispatch.message}
        entries={entries}
        replying={replying}
      />
      <div className="border-t border-[#1f1f23]">
        <div className="mx-auto w-full max-w-3xl px-5 pb-4 pt-3 sm:px-8">
          {chat ? (
            <>
              <ChatControls
                draft={draft}
                pending={replying}
                onDraft={setDraft}
                onSubmit={() => {
                  const content = draft.trim();
                  setDraft("");
                  void replyToChat(content);
                }}
              />
              {chatError || actionError ? (
                <p className="mt-3 text-center text-sm text-zinc-300">
                  {chatError || actionError}
                </p>
              ) : null}
              {awaitingReply && chatError ? (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => void replyToChat()}
                    className="mt-2 text-sm text-zinc-400"
                  >
                    Try the reply again
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <VoiceControls
                phase={voice.inactive ? "disconnected" : voice.phase}
                muted={voice.muted}
                audioMuted={voice.audioMuted}
                typing={typing}
                draft={draft}
                onDraft={setDraft}
                onSubmitText={() => {
                  voice.sendText(draft);
                  setDraft("");
                }}
                onToggleMic={() => voice.setMicMuted(!voice.muted)}
                onToggleAudio={() => voice.setSpeakerMuted(!voice.audioMuted)}
                onToggleTyping={() => setTyping((value) => !value)}
              />
              {voice.error || actionError ? (
                <p className="mt-3 text-center text-sm text-zinc-300">
                  {voice.error || actionError}
                </p>
              ) : null}
              {voice.phase === "error" || voice.inactive ? (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={voice.reconnect}
                    className="mt-2 text-sm text-zinc-400"
                  >
                    Reconnect voice
                  </button>
                </div>
              ) : null}
            </>
          )}
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (!chat) voice.disconnect();
                finished.current = true;
                void abandon({ sessionId }).finally(() =>
                  router.push("/calls"),
                );
              }}
              className="rounded-xl border border-zinc-800 px-4 py-3 text-sm text-zinc-400"
            >
              Exit call
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="flex-1 rounded-xl bg-white px-3 py-3 text-sm font-semibold text-black"
            >
              Complete call
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] leading-5 text-zinc-600">
            Simulated training.{" "}
            {chat
              ? "Your messages are processed by AI and saved for your debrief."
              : "Your voice is processed by AI and the transcript is saved for your debrief."}
          </p>
        </div>
      </div>
      <CompleteCallDialog
        open={confirming}
        pending={finishing}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void finish()}
      />
    </div>
  );
}
