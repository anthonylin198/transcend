import { internalMutation, query } from "../_generated/server";
import { v } from "convex/values";
import { findOwnedSession } from "./access";
import { estimateDebriefCost, roundUsd, type TokenUsage } from "./config";
import { engineForClient, type EngineState } from "./engine";
import { RUBRIC_VERSION } from "./evaluation";

const STALE_MS = 3 * 60 * 1000;

export const claim = internalMutation({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.debriefStatus !== "pending") return null;
    if (
      session.debriefClaimedAt !== undefined &&
      Date.now() - session.debriefClaimedAt < STALE_MS
    ) {
      return null;
    }
    await ctx.db.patch(session._id, { debriefClaimedAt: Date.now() });
    const transcript = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_sequence", (q) => q.eq("sessionId", session._id))
      .collect();
    const events = await ctx.db
      .query("emsEvents")
      .withIndex("by_session", (q) => q.eq("sessionId", session._id))
      .collect();
    let engine: unknown = null;
    try {
      engine = engineForClient(JSON.parse(session.engineState) as EngineState);
    } catch {
      engine = null;
    }
    return {
      scenarioId: session.scenarioId,
      profileId: session.profileId,
      transcriptIncomplete: session.transcriptIncomplete,
      transcript: transcript.map((message) => ({
        speaker: message.speaker,
        roleLabel: message.roleLabel,
        content: message.content,
        interrupted: message.interrupted,
      })),
      events: events.map((event) => ({
        eventType: event.eventType,
        summary: event.payload.slice(0, 4000),
      })),
      engine,
    };
  },
});

export const save = internalMutation({
  args: {
    sessionId: v.id("emsSessions"),
    model: v.string(),
    payload: v.string(),
    usage: v.object({
      inputTextTokens: v.number(),
      outputTextTokens: v.number(),
      cachedTextTokens: v.number(),
    }),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.debriefStatus !== "pending") return;
    const existing = await ctx.db
      .query("emsDebriefs")
      .withIndex("by_session", (q) => q.eq("sessionId", session._id))
      .unique();
    if (existing?.status === "ready") {
      await ctx.db.patch(session._id, { debriefStatus: "ready" });
      return;
    }
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        status: "ready",
        model: args.model,
        rubricVersion: RUBRIC_VERSION,
        payload: args.payload,
        error: undefined,
        createdAt: now,
      });
    } else {
      await ctx.db.insert("emsDebriefs", {
        sessionId: session._id,
        profileId: session.profileId,
        status: "ready",
        model: args.model,
        rubricVersion: RUBRIC_VERSION,
        payload: args.payload,
        createdAt: now,
      });
    }
    const usage: TokenUsage = {
      inputTextTokens: args.usage.inputTextTokens,
      outputTextTokens: args.usage.outputTextTokens,
      inputAudioTokens: 0,
      outputAudioTokens: 0,
      cachedTextTokens: args.usage.cachedTextTokens,
      cachedAudioTokens: 0,
    };
    await ctx.db.insert("emsUsage", {
      sessionId: session._id,
      profileId: session.profileId,
      kind: "debrief",
      model: args.model,
      providerEventId: `debrief:${session._id}:${now}`,
      ...usage,
      estimatedCostUsd: roundUsd(estimateDebriefCost(usage)),
      createdAt: now,
    });
    await ctx.db.patch(session._id, { debriefStatus: "ready" });
  },
});

export const fail = internalMutation({
  args: {
    sessionId: v.id("emsSessions"),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.debriefStatus === "ready") return;
    const existing = await ctx.db
      .query("emsDebriefs")
      .withIndex("by_session", (q) => q.eq("sessionId", session._id))
      .unique();
    const error = args.message.slice(0, 500);
    if (existing) {
      await ctx.db.patch(existing._id, { status: "failed", error });
    } else {
      await ctx.db.insert("emsDebriefs", {
        sessionId: session._id,
        profileId: session.profileId,
        status: "failed",
        model: "",
        rubricVersion: RUBRIC_VERSION,
        payload: "{}",
        error,
        createdAt: Date.now(),
      });
    }
    await ctx.db.patch(session._id, {
      debriefStatus: "failed",
      debriefClaimedAt: undefined,
    });
  },
});

export const get = query({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const owned = await findOwnedSession(ctx, args.sessionId);
    if (!owned) return null;
    const { session } = owned;
    if (session.status !== "completed") return null;
    const debrief = await ctx.db
      .query("emsDebriefs")
      .withIndex("by_session", (q) => q.eq("sessionId", session._id))
      .unique();
    if (!debrief || debrief.status !== "ready") {
      return {
        status: session.debriefStatus,
        error: debrief?.error ?? null,
        debrief: null,
      };
    }
    try {
      return {
        status: "ready" as const,
        error: null,
        model: debrief.model,
        rubricVersion: debrief.rubricVersion,
        createdAt: debrief.createdAt,
        debrief: JSON.parse(debrief.payload),
      };
    } catch {
      return {
        status: "failed" as const,
        error: "The saved evaluation could not be read.",
        debrief: null,
      };
    }
  },
});
