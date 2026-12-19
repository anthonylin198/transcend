import { mutation, query } from "../_generated/server";
import { v } from "convex/values";
import { findOwnedSession, requireOwnedSession } from "./access";
import {
  estimateRealtimeCost,
  estimateTranscriptionCost,
  realtimeModel,
  roundUsd,
  transcriptionModel,
  type TokenUsage,
} from "./config";

const usageArgs = {
  sessionId: v.id("emsSessions"),
  kind: v.union(v.literal("realtime"), v.literal("transcription")),
  model: v.string(),
  providerEventId: v.string(),
  inputTextTokens: v.number(),
  outputTextTokens: v.number(),
  inputAudioTokens: v.number(),
  outputAudioTokens: v.number(),
  cachedTextTokens: v.number(),
  cachedAudioTokens: v.number(),
};

function asUsage(args: {
  inputTextTokens: number;
  outputTextTokens: number;
  inputAudioTokens: number;
  outputAudioTokens: number;
  cachedTextTokens: number;
  cachedAudioTokens: number;
}): TokenUsage {
  const nonNegative = (value: number) =>
    Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  return {
    inputTextTokens: nonNegative(args.inputTextTokens),
    outputTextTokens: nonNegative(args.outputTextTokens),
    inputAudioTokens: nonNegative(args.inputAudioTokens),
    outputAudioTokens: nonNegative(args.outputAudioTokens),
    cachedTextTokens: nonNegative(args.cachedTextTokens),
    cachedAudioTokens: nonNegative(args.cachedAudioTokens),
  };
}

export const record = mutation({
  args: usageArgs,
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSession(ctx, args.sessionId);
    const providerEventId = args.providerEventId.trim().slice(0, 160);
    if (!providerEventId) return { saved: false };
    const existing = await ctx.db
      .query("emsUsage")
      .withIndex("by_session_event", (q) =>
        q.eq("sessionId", session._id).eq("providerEventId", providerEventId),
      )
      .unique();
    if (existing) return { saved: false };
    const usage = asUsage(args);
    const model =
      args.kind === "transcription" ? transcriptionModel() : realtimeModel();
    const estimatedCostUsd = roundUsd(
      args.kind === "transcription"
        ? estimateTranscriptionCost(usage)
        : estimateRealtimeCost(usage),
    );
    await ctx.db.insert("emsUsage", {
      sessionId: session._id,
      profileId: session.profileId,
      kind: args.kind,
      model,
      providerEventId,
      ...usage,
      estimatedCostUsd,
      createdAt: Date.now(),
    });
    return { saved: true, estimatedCostUsd };
  },
});

export const summary = query({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const owned = await findOwnedSession(ctx, args.sessionId);
    if (!owned) return null;
    const { session } = owned;
    const rows = await ctx.db
      .query("emsUsage")
      .withIndex("by_session", (q) => q.eq("sessionId", session._id))
      .collect();
    const totals = {
      inputTextTokens: 0,
      outputTextTokens: 0,
      inputAudioTokens: 0,
      outputAudioTokens: 0,
      cachedTextTokens: 0,
      cachedAudioTokens: 0,
      estimatedCostUsd: 0,
      realtimeCostUsd: 0,
      transcriptionCostUsd: 0,
      chatCostUsd: 0,
      debriefCostUsd: 0,
    };
    for (const row of rows) {
      totals.inputTextTokens += row.inputTextTokens;
      totals.outputTextTokens += row.outputTextTokens;
      totals.inputAudioTokens += row.inputAudioTokens;
      totals.outputAudioTokens += row.outputAudioTokens;
      totals.cachedTextTokens += row.cachedTextTokens;
      totals.cachedAudioTokens += row.cachedAudioTokens;
      totals.estimatedCostUsd += row.estimatedCostUsd;
      if (row.kind === "realtime")
        totals.realtimeCostUsd += row.estimatedCostUsd;
      if (row.kind === "transcription") {
        totals.transcriptionCostUsd += row.estimatedCostUsd;
      }
      if (row.kind === "chat") totals.chatCostUsd += row.estimatedCostUsd;
      if (row.kind === "debrief") totals.debriefCostUsd += row.estimatedCostUsd;
    }
    return {
      ...totals,
      estimatedCostUsd: roundUsd(totals.estimatedCostUsd),
      realtimeCostUsd: roundUsd(totals.realtimeCostUsd),
      transcriptionCostUsd: roundUsd(totals.transcriptionCostUsd),
      chatCostUsd: roundUsd(totals.chatCostUsd),
      debriefCostUsd: roundUsd(totals.debriefCostUsd),
      mode: session.mode ?? "voice",
      durationMs: (session.completedAt ?? Date.now()) - session.startedAt,
      models: [...new Set(rows.map((row) => row.model))],
      pricedAsEstimate: true,
    };
  },
});
