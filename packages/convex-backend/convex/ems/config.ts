/**
 * EMS model and price configuration.
 *
 * Prices are USD per 1,000,000 tokens from the OpenAI pricing page
 * (checked 2026-12-11) unless noted. Cached tokens are a subset of input
 * tokens and are billed at the cached rate; the remainder uses the input rate.
 * These figures are estimates for product planning, not an invoice.
 *
 * https://developers.openai.com/api/docs/pricing
 * https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini
 * https://developers.openai.com/api/docs/models/gpt-6.1-terra
 */

export type CallMode = "voice" | "chat";

export const EMS_LIMITS = {
  maxCallMs: 20 * 60 * 1000,
  inactivityMs: 8 * 60 * 1000,
  maxStartsPerHour: 8,
  maxRealtimeConnections: 6,
  duplicateStartWindowMs: 15_000,
  clientSecretTtlSeconds: 10 * 60,
  maxOutputTokens: 2048,
  maxChatTurns: 200,
  maxChatMessageChars: 2000,
  chatPendingMs: 90_000,
};

/**
 * Chat calls send the full instructions every turn, so the cached input rate
 * matters most. Terra follows the facilitator rules well at low reasoning
 * effort; gpt-6-luna is cheaper but weaker at staying in role.
 */
export function chatModel(): string {
  return process.env.EMS_CHAT_MODEL?.trim() || "gpt-6.1-terra";
}

export function chatReasoningEffort(): string {
  return process.env.EMS_CHAT_REASONING_EFFORT?.trim() || "low";
}

export function realtimeModel(): string {
  return process.env.EMS_REALTIME_MODEL?.trim() || "gpt-realtime-2.1-mini";
}

export function debriefModel(): string {
  return process.env.EMS_DEBRIEF_MODEL?.trim() || "gpt-4.1-mini";
}

export function transcriptionModel(): string {
  return (
    process.env.EMS_TRANSCRIPTION_MODEL?.trim() || "gpt-4o-mini-transcribe"
  );
}

export const REALTIME_TURN_DETECTION = {
  type: "semantic_vad",
  eagerness: "low",
  create_response: true,
  interrupt_response: true,
} as const;

export const REALTIME_PRICING = {
  textInput: 0.6,
  textCachedInput: 0.06,
  textOutput: 2.4,
  audioInput: 10,
  audioCachedInput: 0.3,
  audioOutput: 20,
};

export const DEBRIEF_PRICING = {
  model: "gpt-4.1-mini",
  textInput: 0.4,
  textCachedInput: 0.1,
  textOutput: 1.6,
};

export const CHAT_PRICING = {
  model: "gpt-6.1-terra",
  textInput: 1,
  textCachedInput: 0.05,
  textOutput: 5,
};

export const TRANSCRIPTION_PRICING = {
  model: "gpt-4o-mini-transcribe",
  textInput: 1.25,
  textOutput: 5,
  // Also published as $0.003 / minute. Token usage is used when the API
  // reports it. The per-minute rate is not added on top of token charges.
  perMinute: 0.003,
};

export type TokenUsage = {
  inputTextTokens: number;
  outputTextTokens: number;
  inputAudioTokens: number;
  outputAudioTokens: number;
  cachedTextTokens: number;
  cachedAudioTokens: number;
};

export function emptyUsage(): TokenUsage {
  return {
    inputTextTokens: 0,
    outputTextTokens: 0,
    inputAudioTokens: 0,
    outputAudioTokens: 0,
    cachedTextTokens: 0,
    cachedAudioTokens: 0,
  };
}

function tokens(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function rate(amount: number, perMillion: number): number {
  return (amount / 1_000_000) * perMillion;
}

export function estimateRealtimeCost(usage: TokenUsage): number {
  const cachedText = Math.min(usage.cachedTextTokens, usage.inputTextTokens);
  const cachedAudio = Math.min(usage.cachedAudioTokens, usage.inputAudioTokens);
  return (
    rate(usage.inputTextTokens - cachedText, REALTIME_PRICING.textInput) +
    rate(cachedText, REALTIME_PRICING.textCachedInput) +
    rate(usage.outputTextTokens, REALTIME_PRICING.textOutput) +
    rate(usage.inputAudioTokens - cachedAudio, REALTIME_PRICING.audioInput) +
    rate(cachedAudio, REALTIME_PRICING.audioCachedInput) +
    rate(usage.outputAudioTokens, REALTIME_PRICING.audioOutput)
  );
}

export function estimateDebriefCost(usage: TokenUsage): number {
  const cachedText = Math.min(usage.cachedTextTokens, usage.inputTextTokens);
  return (
    rate(usage.inputTextTokens - cachedText, DEBRIEF_PRICING.textInput) +
    rate(cachedText, DEBRIEF_PRICING.textCachedInput) +
    rate(usage.outputTextTokens, DEBRIEF_PRICING.textOutput)
  );
}

export function estimateChatCost(usage: TokenUsage): number {
  const cachedText = Math.min(usage.cachedTextTokens, usage.inputTextTokens);
  return (
    rate(usage.inputTextTokens - cachedText, CHAT_PRICING.textInput) +
    rate(cachedText, CHAT_PRICING.textCachedInput) +
    rate(usage.outputTextTokens, CHAT_PRICING.textOutput)
  );
}

export function estimateTranscriptionCost(usage: TokenUsage): number {
  return (
    rate(
      usage.inputTextTokens + usage.inputAudioTokens,
      TRANSCRIPTION_PRICING.textInput,
    ) + rate(usage.outputTextTokens, TRANSCRIPTION_PRICING.textOutput)
  );
}

export function parseRealtimeUsage(value: unknown): TokenUsage | null {
  if (typeof value !== "object" || value === null) return null;
  const usage = value as Record<string, unknown>;
  const inputDetails = isRecord(usage.input_token_details)
    ? usage.input_token_details
    : {};
  const outputDetails = isRecord(usage.output_token_details)
    ? usage.output_token_details
    : {};
  const cachedDetails = isRecord(inputDetails.cached_tokens_details)
    ? inputDetails.cached_tokens_details
    : {};
  const inputText = tokens(inputDetails.text_tokens);
  const inputAudio = tokens(inputDetails.audio_tokens);
  const outputText = tokens(outputDetails.text_tokens);
  const outputAudio = tokens(outputDetails.audio_tokens);
  let cachedText = tokens(cachedDetails.text_tokens);
  let cachedAudio = tokens(cachedDetails.audio_tokens);
  const cachedTotal = tokens(inputDetails.cached_tokens);
  if (cachedText + cachedAudio === 0 && cachedTotal > 0) {
    cachedText = Math.min(cachedTotal, inputText);
    cachedAudio = Math.min(Math.max(0, cachedTotal - cachedText), inputAudio);
  }
  if (
    inputText +
      inputAudio +
      outputText +
      outputAudio +
      cachedText +
      cachedAudio ===
    0
  ) {
    return null;
  }
  return {
    inputTextTokens: inputText,
    outputTextTokens: outputText,
    inputAudioTokens: inputAudio,
    outputAudioTokens: outputAudio,
    cachedTextTokens: cachedText,
    cachedAudioTokens: cachedAudio,
  };
}

export function parseTextUsage(value: unknown): TokenUsage | null {
  if (!isRecord(value)) return null;
  const input = tokens(value.input_tokens);
  const output = tokens(value.output_tokens);
  const details = isRecord(value.input_tokens_details)
    ? value.input_tokens_details
    : isRecord(value.input_token_details)
      ? value.input_token_details
      : {};
  const cached = Math.min(tokens(details.cached_tokens), input);
  if (input + output === 0) return null;
  return {
    inputTextTokens: input,
    outputTextTokens: output,
    inputAudioTokens: 0,
    outputAudioTokens: 0,
    cachedTextTokens: cached,
    cachedAudioTokens: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
