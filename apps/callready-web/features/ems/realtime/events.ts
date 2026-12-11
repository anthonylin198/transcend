export type VoicePhase =
  | "connecting"
  | "listening"
  | "processing"
  | "retrieving"
  | "speaking"
  | "disconnected"
  | "error";

export type TranscriptLine = {
  providerItemId: string;
  speaker: "student" | "facilitator";
  roleLabel: string;
  content: string;
  interrupted: boolean;
  status: "partial" | "final";
  source: string;
  responseId?: string;
};

export type ToolCall = {
  callId: string;
  name: string;
  arguments: string;
  responseId: string;
};

export type UsageEffect = {
  providerEventId: string;
  kind: "realtime" | "transcription";
  inputTextTokens: number;
  outputTextTokens: number;
  inputAudioTokens: number;
  outputAudioTokens: number;
  cachedTextTokens: number;
  cachedAudioTokens: number;
};

export type RealtimeEffect =
  | { type: "persist"; line: TranscriptLine }
  | { type: "execute_tools"; calls: ToolCall[] }
  | { type: "usage"; usage: UsageEffect }
  | { type: "error"; message: string }
  | { type: "playback_cleared" };

export type ReducerState = {
  phase: VoicePhase;
  responseInProgress: boolean;
  userSpeaking: boolean;
  activeResponseId: string | null;
  interruptedResponses: string[];
  closedResponses: Record<string, { interrupted: boolean }>;
  pendingTools: ToolCall[];
  executedToolIds: string[];
  finalizedItemIds: string[];
  lines: TranscriptLine[];
  audioTranscriptIds: string[];
};

export function initialRealtimeState(): ReducerState {
  return {
    phase: "connecting",
    responseInProgress: false,
    userSpeaking: false,
    activeResponseId: null,
    interruptedResponses: [],
    closedResponses: {},
    pendingTools: [],
    executedToolIds: [],
    finalizedItemIds: [],
    lines: [],
    audioTranscriptIds: [],
  };
}

type Reduced = { state: ReducerState; effects: RealtimeEffect[] };

export function markToolsFinished(state: ReducerState): ReducerState {
  if (state.phase !== "retrieving") return state;
  return { ...state, phase: "listening" };
}

export function shouldCreateResponseAfterTools(state: {
  userSpeaking: boolean;
  responseInProgress: boolean;
}): boolean {
  return !state.userSpeaking && !state.responseInProgress;
}

export function reduceRealtimeEvent(
  state: ReducerState,
  event: unknown,
): { state: ReducerState; effects: RealtimeEffect[] } {
  if (!isRecord(event) || typeof event.type !== "string") {
    return { state, effects: [] };
  }
  switch (event.type) {
    case "input_audio_buffer.speech_started":
      return speechStarted(state);
    case "input_audio_buffer.speech_stopped":
      return {
        state: {
          ...state,
          userSpeaking: false,
          phase: (state.pendingTools.length > 0
            ? "retrieving"
            : "processing") satisfies VoicePhase,
        },
        effects: [],
      };
    case "response.created":
      return responseCreated(state, event);
    case "response.output_audio_transcript.delta":
      return assistantDelta(state, event, "audio");
    case "response.output_audio_transcript.done":
      return assistantDone(state, event, "audio");
    case "response.output_text.delta":
      return assistantDelta(state, event, "text");
    case "response.output_text.done":
      return assistantDone(state, event, "text");
    case "conversation.item.input_audio_transcription.delta":
      return studentDelta(state, event);
    case "conversation.item.input_audio_transcription.completed":
      return studentCompleted(state, event);
    case "response.function_call_arguments.done":
      return toolArgumentsDone(state, event);
    case "response.done":
      return responseDone(state, event);
    case "output_audio_buffer.started":
      return {
        state: { ...state, phase: "speaking" },
        effects: [],
      };
    case "output_audio_buffer.stopped":
      return {
        state: {
          ...state,
          phase:
            state.pendingTools.length > 0
              ? "retrieving"
              : state.userSpeaking
                ? "listening"
                : "listening",
        },
        effects: [],
      };
    case "output_audio_buffer.cleared":
      return playbackCleared(state);
    case "error":
      return {
        state: { ...state, phase: "error" },
        effects: [
          {
            type: "error",
            message:
              errorMessage(event) || "The voice session reported an error.",
          },
        ],
      };
    default:
      return { state, effects: [] };
  }
}

export function mergeTranscript<T extends { providerItemId: string }>(
  saved: T[],
  drafts: TranscriptLine[],
): Array<T | TranscriptLine> {
  const savedIds = new Set(saved.map((message) => message.providerItemId));
  const pending = drafts.filter(
    (line) => line.status === "partial" && !savedIds.has(line.providerItemId),
  );
  return [...saved, ...pending];
}

function speechStarted(state: ReducerState) {
  const interrupted = new Set(state.interruptedResponses);
  if (
    state.activeResponseId &&
    (state.phase === "speaking" || state.responseInProgress)
  ) {
    interrupted.add(state.activeResponseId);
  }
  return {
    state: {
      ...state,
      userSpeaking: true,
      phase: "listening" as const,
      interruptedResponses: [...interrupted],
    },
    effects: [] as RealtimeEffect[],
  };
}

function responseCreated(
  state: ReducerState,
  event: Record<string, unknown>,
): Reduced {
  const response = isRecord(event.response) ? event.response : {};
  const responseId =
    typeof response.id === "string"
      ? response.id
      : typeof event.response_id === "string"
        ? event.response_id
        : state.activeResponseId;
  return {
    state: {
      ...state,
      responseInProgress: true,
      activeResponseId: responseId,
      phase: (state.phase === "speaking"
        ? "speaking"
        : "processing") satisfies VoicePhase,
    },
    effects: [] as RealtimeEffect[],
  };
}

function assistantDelta(
  state: ReducerState,
  event: Record<string, unknown>,
  source: "audio" | "text",
): Reduced {
  const itemId = stringField(event, "item_id");
  const delta = stringField(event, "delta");
  if (!itemId || state.finalizedItemIds.includes(itemId))
    return { state, effects: [] };
  if (source === "text" && state.audioTranscriptIds.includes(itemId)) {
    return { state, effects: [] };
  }
  const current = state.lines.find((line) => line.providerItemId === itemId);
  const content = `${current?.content ?? ""}${delta}`;
  const line: TranscriptLine = {
    providerItemId: itemId,
    speaker: "facilitator",
    roleLabel: current?.roleLabel ?? "Facilitator",
    content,
    interrupted: false,
    status: "partial",
    source: source === "audio" ? "output_transcript" : "output_text",
    responseId: stringField(event, "response_id") || current?.responseId,
  };
  return { state: { ...state, lines: upsert(state.lines, line) }, effects: [] };
}

function assistantDone(
  state: ReducerState,
  event: Record<string, unknown>,
  source: "audio" | "text",
): Reduced {
  const itemId = stringField(event, "item_id");
  const transcript =
    stringField(event, "transcript") || stringField(event, "text");
  if (!itemId) return { state, effects: [] };
  if (state.finalizedItemIds.includes(itemId)) {
    const current = state.lines.find((line) => line.providerItemId === itemId);
    const content = transcript.trim();
    if (!current || !content || current.content === content)
      return { state, effects: [] };
    const line: TranscriptLine = { ...current, content, status: "final" };
    return {
      state: { ...state, lines: upsert(state.lines, line) },
      effects: [{ type: "persist", line } satisfies RealtimeEffect],
    };
  }
  if (source === "text" && state.audioTranscriptIds.includes(itemId)) {
    return { state, effects: [] };
  }
  const responseId = stringField(event, "response_id");
  const current = state.lines.find((line) => line.providerItemId === itemId);
  const closed = responseId ? state.closedResponses[responseId] : undefined;
  const interrupted = closed?.interrupted ?? false;
  const line: TranscriptLine = {
    providerItemId: itemId,
    speaker: "facilitator",
    roleLabel: current?.roleLabel ?? "Facilitator",
    content: transcript || current?.content || "",
    interrupted,
    status: closed ? "final" : "partial",
    source: source === "audio" ? "output_transcript" : "output_text",
    responseId: responseId || current?.responseId,
  };
  const audioTranscriptIds =
    source === "audio"
      ? [...state.audioTranscriptIds, itemId]
      : state.audioTranscriptIds;
  if (!closed || !line.content.trim()) {
    return {
      state: { ...state, lines: upsert(state.lines, line), audioTranscriptIds },
      effects: [],
    };
  }
  return {
    state: {
      ...state,
      lines: upsert(state.lines, line),
      audioTranscriptIds,
      finalizedItemIds: [...state.finalizedItemIds, itemId],
    },
    effects: [{ type: "persist", line } satisfies RealtimeEffect],
  };
}

function studentDelta(state: ReducerState, event: Record<string, unknown>) {
  const itemId = stringField(event, "item_id");
  const delta = stringField(event, "delta");
  if (!itemId || state.finalizedItemIds.includes(itemId))
    return { state, effects: [] };
  const current = state.lines.find((line) => line.providerItemId === itemId);
  const line: TranscriptLine = {
    providerItemId: itemId,
    speaker: "student",
    roleLabel: "Student",
    content: `${current?.content ?? ""}${delta}`,
    interrupted: false,
    status: "partial",
    source: "input_transcription",
  };
  return { state: { ...state, lines: upsert(state.lines, line) }, effects: [] };
}

function studentCompleted(state: ReducerState, event: Record<string, unknown>) {
  const itemId = stringField(event, "item_id");
  const transcript = stringField(event, "transcript");
  if (
    !itemId ||
    !transcript.trim() ||
    state.finalizedItemIds.includes(itemId)
  ) {
    return { state, effects: usageFromTranscription(state, event) };
  }
  const line: TranscriptLine = {
    providerItemId: itemId,
    speaker: "student",
    roleLabel: "Student",
    content: transcript.trim(),
    interrupted: false,
    status: "final",
    source: "input_transcription",
  };
  const effects: RealtimeEffect[] = [{ type: "persist", line }];
  const usage = transcriptionUsage(event);
  if (usage) effects.push({ type: "usage", usage });
  return {
    state: {
      ...state,
      lines: upsert(state.lines, line),
      finalizedItemIds: [...state.finalizedItemIds, itemId],
    },
    effects,
  };
}

function toolArgumentsDone(
  state: ReducerState,
  event: Record<string, unknown>,
) {
  const callId = stringField(event, "call_id");
  const name = stringField(event, "name");
  const responseId = stringField(event, "response_id");
  if (!callId || !name || state.executedToolIds.includes(callId)) {
    return { state, effects: [] };
  }
  if (state.pendingTools.some((call) => call.callId === callId)) {
    return { state, effects: [] };
  }
  const call: ToolCall = {
    callId,
    name,
    arguments: stringField(event, "arguments") || "{}",
    responseId,
  };
  const pendingTools = [...state.pendingTools, call];
  const next = { ...state, pendingTools, phase: "retrieving" as const };
  if (!responseId || !state.closedResponses[responseId]) {
    return { state: next, effects: [] };
  }
  return flushTools(next, responseId);
}

function responseDone(state: ReducerState, event: Record<string, unknown>) {
  const response = isRecord(event.response) ? event.response : event;
  const responseId =
    stringField(response, "id") ||
    stringField(event, "response_id") ||
    state.activeResponseId ||
    "";
  const status = stringField(response, "status");
  const interrupted =
    status === "cancelled" ||
    status === "incomplete" ||
    state.interruptedResponses.includes(responseId);
  const closedResponses = {
    ...state.closedResponses,
    ...(responseId ? { [responseId]: { interrupted } } : {}),
  };
  const lines = state.lines.map((line) => {
    if (line.speaker !== "facilitator" || line.responseId !== responseId)
      return line;
    if (!line.content.trim()) return line;
    return { ...line, interrupted, status: "final" as const };
  });
  const effects: RealtimeEffect[] = [];
  const finalized = new Set(state.finalizedItemIds);
  for (const line of lines) {
    if (line.speaker !== "facilitator" || line.responseId !== responseId)
      continue;
    if (!line.content.trim() || finalized.has(line.providerItemId)) continue;
    finalized.add(line.providerItemId);
    effects.push({ type: "persist", line });
  }
  const usage = realtimeUsage(response, responseId);
  if (usage) effects.push({ type: "usage", usage });
  const base: ReducerState = {
    ...state,
    lines,
    closedResponses,
    finalizedItemIds: [...finalized],
    responseInProgress: false,
    activeResponseId:
      state.activeResponseId === responseId ? null : state.activeResponseId,
    phase: state.userSpeaking ? "listening" : "processing",
  };
  const flushed = responseId
    ? flushTools(base, responseId)
    : { state: base, effects: [] };
  return { state: flushed.state, effects: [...effects, ...flushed.effects] };
}

function flushTools(state: ReducerState, responseId: string) {
  const calls = state.pendingTools.filter(
    (call) =>
      call.responseId === responseId &&
      !state.executedToolIds.includes(call.callId),
  );
  if (calls.length === 0) {
    return {
      state: {
        ...state,
        phase: state.userSpeaking ? ("listening" as const) : state.phase,
      },
      effects: [] as RealtimeEffect[],
    };
  }
  return {
    state: {
      ...state,
      pendingTools: state.pendingTools.filter(
        (call) => call.responseId !== responseId,
      ),
      executedToolIds: [
        ...state.executedToolIds,
        ...calls.map((call) => call.callId),
      ],
      phase: "retrieving" as const,
    },
    effects: [{ type: "execute_tools" as const, calls }],
  };
}

function playbackCleared(state: ReducerState) {
  const interrupted = new Set(state.interruptedResponses);
  if (state.activeResponseId) interrupted.add(state.activeResponseId);
  return {
    state: {
      ...state,
      phase: "listening" as const,
      interruptedResponses: [...interrupted],
    },
    effects: [{ type: "playback_cleared" as const }],
  };
}

function usageFromTranscription(
  state: ReducerState,
  event: Record<string, unknown>,
): RealtimeEffect[] {
  const usage = transcriptionUsage(event);
  return usage ? [{ type: "usage", usage }] : [];
}

function transcriptionUsage(
  event: Record<string, unknown>,
): UsageEffect | null {
  const parsed = parseUsage(event.usage);
  if (!parsed) return null;
  const itemId =
    stringField(event, "item_id") || stringField(event, "event_id");
  if (!itemId) return null;
  return {
    providerEventId: `transcription:${itemId}`,
    kind: "transcription",
    ...parsed,
  };
}

function realtimeUsage(
  response: Record<string, unknown>,
  responseId: string,
): UsageEffect | null {
  const parsed = parseUsage(response.usage);
  if (!parsed || !responseId) return null;
  return {
    providerEventId: `realtime:${responseId}`,
    kind: "realtime",
    ...parsed,
  };
}

function parseUsage(value: unknown) {
  if (!isRecord(value)) return null;
  const input = isRecord(value.input_token_details)
    ? value.input_token_details
    : {};
  const output = isRecord(value.output_token_details)
    ? value.output_token_details
    : {};
  const cached = isRecord(input.cached_tokens_details)
    ? input.cached_tokens_details
    : {};
  const numbers = {
    inputTextTokens: numberField(input, "text_tokens"),
    outputTextTokens: numberField(output, "text_tokens"),
    inputAudioTokens: numberField(input, "audio_tokens"),
    outputAudioTokens: numberField(output, "audio_tokens"),
    cachedTextTokens: numberField(cached, "text_tokens"),
    cachedAudioTokens: numberField(cached, "audio_tokens"),
  };
  const cachedTotal = numberField(input, "cached_tokens");
  if (
    numbers.cachedTextTokens + numbers.cachedAudioTokens === 0 &&
    cachedTotal > 0
  ) {
    numbers.cachedTextTokens = Math.min(cachedTotal, numbers.inputTextTokens);
    numbers.cachedAudioTokens = Math.min(
      Math.max(0, cachedTotal - numbers.cachedTextTokens),
      numbers.inputAudioTokens,
    );
  }
  if (Object.values(numbers).every((item) => item === 0)) return null;
  return numbers;
}

function upsert(
  lines: TranscriptLine[],
  line: TranscriptLine,
): TranscriptLine[] {
  const index = lines.findIndex(
    (item) => item.providerItemId === line.providerItemId,
  );
  if (index === -1) return [...lines, line];
  const next = [...lines];
  next[index] = line;
  return next;
}

function errorMessage(event: Record<string, unknown>): string {
  if (typeof event.message === "string") return event.message;
  if (isRecord(event.error) && typeof event.error.message === "string") {
    return event.error.message;
  }
  return "";
}

function stringField(record: Record<string, unknown>, key: string): string {
  return typeof record[key] === "string" ? record[key] : "";
}

function numberField(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
