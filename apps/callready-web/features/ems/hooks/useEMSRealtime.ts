"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playDispatchTone } from "@/lib/realtime/audio";
import {
  connectWebRTC,
  describeMediaError,
  type RealtimeConnection,
} from "@/lib/realtime/webrtc";
import {
  initialRealtimeState,
  markToolsFinished,
  reduceRealtimeEvent,
  shouldCreateResponseAfterTools,
  type RealtimeEffect,
  type ReducerState,
  type ToolCall,
  type TranscriptLine,
  type UsageEffect,
  type VoicePhase,
} from "../realtime/events";

const INACTIVITY_MS = 8 * 60 * 1000;

type MintedSession = {
  value: string;
  mode: "dispatch" | "resume";
  resumeContext: string | null;
};

type Slot = {
  connection: RealtimeConnection | null;
  connecting: Promise<RealtimeConnection> | null;
  releaseTimer: number | null;
};

const slots = new Map<string, Slot>();

function slotFor(sessionId: string): Slot {
  const existing = slots.get(sessionId);
  if (existing) return existing;
  const created: Slot = {
    connection: null,
    connecting: null,
    releaseTimer: null,
  };
  slots.set(sessionId, created);
  return created;
}

export function useEMSRealtime(options: {
  enabled: boolean;
  sessionId: string | null;
  dispatchDelivered: boolean;
  mint: (dispatchDelivered: boolean) => Promise<MintedSession>;
  executeTool: (
    call: Omit<ToolCall, "arguments"> & { arguments: unknown },
  ) => Promise<unknown>;
  persist: (line: TranscriptLine) => void;
  recordUsage: (usage: UsageEffect) => void;
}) {
  const [phase, setPhase] = useState<VoicePhase>(
    options.enabled ? "connecting" : "disconnected",
  );
  const [drafts, setDrafts] = useState<TranscriptLine[]>([]);
  const [muted, setMuted] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [inactive, setInactive] = useState(false);
  const sessionKey = `${options.sessionId ?? ""}:${attempt}:${options.enabled}`;
  const [seenKey, setSeenKey] = useState(sessionKey);
  if (seenKey !== sessionKey) {
    setSeenKey(sessionKey);
    if (options.enabled && options.sessionId) {
      setPhase("connecting");
      setError(null);
      setInactive(false);
    }
  }
  const stateRef = useRef<ReducerState>(initialRealtimeState());
  const optionsRef = useRef(options);
  const channelRef = useRef<RTCDataChannel | null>(null);
  const dispatchLabeled = useRef(options.dispatchDelivered);
  const inactivityTimer = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const audioMutedRef = useRef(false);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const touchActivity = useCallback(() => {
    if (inactivityTimer.current) window.clearTimeout(inactivityTimer.current);
    inactivityTimer.current = window.setTimeout(() => {
      setInactive(true);
      setPhase("disconnected");
      const current = optionsRef.current.sessionId;
      if (!current) return;
      const slot = slots.get(current);
      slot?.connection?.close();
      slots.delete(current);
    }, INACTIVITY_MS);
  }, []);

  const send = useCallback((payload: unknown) => {
    const channel = channelRef.current;
    if (!channel || channel.readyState !== "open") return;
    channel.send(JSON.stringify(payload));
  }, []);

  const runTools = useCallback(
    async (calls: ToolCall[]) => {
      for (const call of calls) {
        let output: unknown;
        try {
          output = await optionsRef.current.executeTool({
            ...call,
            arguments: JSON.parse(call.arguments || "{}") as unknown,
          });
        } catch (toolError) {
          output = {
            error:
              toolError instanceof Error
                ? toolError.message
                : "The simulation could not complete that request.",
          };
        }
        send({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: call.callId,
            output: JSON.stringify(output ?? { error: "Empty tool result" }),
          },
        });
      }
      stateRef.current = markToolsFinished(stateRef.current);
      setPhase(stateRef.current.phase);
      if (shouldCreateResponseAfterTools(stateRef.current)) {
        stateRef.current = { ...stateRef.current, responseInProgress: true };
        send({ type: "response.create" });
      }
    },
    [send],
  );

  const applyEffects = useCallback(
    (effects: RealtimeEffect[]) => {
      for (const effect of effects) {
        if (effect.type === "persist") {
          const line =
            effect.line.speaker === "facilitator"
              ? {
                  ...effect.line,
                  roleLabel: dispatchLabeled.current
                    ? "Facilitator"
                    : "Dispatch",
                }
              : effect.line;
          if (effect.line.speaker === "facilitator")
            dispatchLabeled.current = true;
          optionsRef.current.persist(line);
          touchActivity();
        } else if (effect.type === "usage") {
          optionsRef.current.recordUsage(effect.usage);
        } else if (effect.type === "error") {
          setError(effect.message);
        } else if (effect.type === "execute_tools") {
          void runTools(effect.calls);
        }
      }
    },
    [runTools, touchActivity],
  );

  const onEvent = useCallback(
    (event: unknown) => {
      if (
        typeof event === "object" &&
        event !== null &&
        "type" in event &&
        (event as { type?: string }).type ===
          "input_audio_buffer.speech_started"
      ) {
        touchActivity();
      }
      const reduced = reduceRealtimeEvent(stateRef.current, event);
      stateRef.current = reduced.state;
      setPhase(reduced.state.phase);
      setDrafts(
        reduced.state.lines.filter((line) => line.status === "partial"),
      );
      applyEffects(reduced.effects);
    },
    [applyEffects, touchActivity],
  );

  useEffect(() => {
    if (!options.enabled || !options.sessionId) return;
    const sessionId = options.sessionId;
    const slot = slotFor(sessionId);
    if (slot.releaseTimer) {
      window.clearTimeout(slot.releaseTimer);
      slot.releaseTimer = null;
    }
    let cancelled = false;
    dispatchLabeled.current = optionsRef.current.dispatchDelivered;
    if (!slot.connection) stateRef.current = initialRealtimeState();
    touchActivity();

    const attach = (connection: RealtimeConnection) => {
      channelRef.current = connection.dataChannel;
      connection.audio.muted = audioMutedRef.current;
      connection.localStream.getAudioTracks().forEach((track) => {
        track.enabled = !mutedRef.current;
      });
      connection.peer.onconnectionstatechange = () => {
        if (
          connection.peer.connectionState === "failed" ||
          connection.peer.connectionState === "disconnected"
        ) {
          setError(
            "The voice connection dropped. You can reconnect without resetting the patient.",
          );
          setPhase("error");
        }
      };
      connection.dataChannel.onmessage = (message) => {
        try {
          onEvent(JSON.parse(String(message.data)) as unknown);
        } catch {
          setError("A voice event could not be read.");
        }
      };
      const open = () => {
        if (cancelled) return;
        if (connection.mode === "resume" && connection.resumeContext) {
          send({
            type: "conversation.item.create",
            item: {
              type: "message",
              role: "system",
              content: [{ type: "input_text", text: connection.resumeContext }],
            },
          });
          setPhase("listening");
          return;
        }
        if (connection.mode === "dispatch") {
          try {
            playDispatchTone();
          } catch {
            // The browser may block audio until the next gesture.
          }
          send({
            type: "response.create",
            response: {
              instructions:
                "Deliver only the dispatch message now, then stop and wait. Do not add findings or questions.",
            },
          });
          connection.mode = "resume";
        }
      };
      if (connection.dataChannel.readyState === "open") open();
      else connection.dataChannel.onopen = open;
    };

    const start = async () => {
      try {
        if (slot.connection) {
          if (!cancelled) attach(slot.connection);
          return;
        }
        if (!slot.connecting) {
          slot.connecting = (async () => {
            const minted = await optionsRef.current.mint(
              optionsRef.current.dispatchDelivered,
            );
            const connection = await connectWebRTC(minted.value);
            connection.mode = minted.mode;
            connection.resumeContext = minted.resumeContext;
            return connection;
          })().finally(() => {
            slot.connecting = null;
          });
        }
        const connection = await slot.connecting;
        if (!connection) return;
        slot.connection = connection;
        if (cancelled) return;
        attach(connection);
      } catch (connectError) {
        if (cancelled) return;
        setError(
          connectError instanceof DOMException
            ? describeMediaError(connectError)
            : connectError instanceof Error
              ? connectError.message
              : describeMediaError(connectError),
        );
        setPhase("error");
      }
    };
    void start();

    return () => {
      cancelled = true;
      channelRef.current = null;
      slot.releaseTimer = window.setTimeout(() => {
        slot.connection?.close();
        slot.connection = null;
        slots.delete(sessionId);
      }, 400);
      if (inactivityTimer.current) window.clearTimeout(inactivityTimer.current);
    };
  }, [
    attempt,
    onEvent,
    options.enabled,
    options.sessionId,
    send,
    touchActivity,
  ]);

  const setMicMuted = useCallback((value: boolean) => {
    mutedRef.current = value;
    setMuted(value);
    const sessionId = optionsRef.current.sessionId;
    if (!sessionId) return;
    slots
      .get(sessionId)
      ?.connection?.localStream.getAudioTracks()
      .forEach((track) => {
        track.enabled = !value;
      });
  }, []);

  const setSpeakerMuted = useCallback((value: boolean) => {
    audioMutedRef.current = value;
    setAudioMuted(value);
    const sessionId = optionsRef.current.sessionId;
    if (!sessionId) return;
    const connection = slots.get(sessionId)?.connection;
    if (connection) connection.audio.muted = value;
  }, []);

  const sendText = useCallback(
    (text: string) => {
      const content = text.trim();
      if (!content) return;
      send({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text: content }],
        },
      });
      send({ type: "response.create" });
      optionsRef.current.persist({
        providerItemId: `text-${Date.now()}`,
        speaker: "student",
        roleLabel: "Student",
        content,
        interrupted: false,
        status: "final",
        source: "text_input",
      });
      touchActivity();
    },
    [send, touchActivity],
  );

  const disconnect = useCallback(() => {
    const sessionId = optionsRef.current.sessionId;
    if (sessionId) {
      const slot = slots.get(sessionId);
      if (slot?.releaseTimer) window.clearTimeout(slot.releaseTimer);
      slot?.connection?.close();
      slots.delete(sessionId);
    }
    channelRef.current = null;
    setPhase("disconnected");
  }, []);

  const reconnect = useCallback(() => {
    disconnect();
    setAttempt((value) => value + 1);
  }, [disconnect]);

  const flushDrafts = useCallback(() => {
    return stateRef.current.lines.filter(
      (line) => line.status === "partial" && line.content.trim(),
    );
  }, []);

  return {
    phase,
    drafts,
    muted,
    audioMuted,
    error,
    inactive,
    setMicMuted,
    setSpeakerMuted,
    sendText,
    disconnect,
    reconnect,
    flushDrafts,
  };
}
