import { mutation, query } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { v } from "convex/values";
import { getCurrentProfileOrThrow } from "../lib/currentProfile";
import { findOwnedSession, requireOwnedSession } from "./access";
import { EMS_LIMITS, type CallMode } from "./config";
import { shouldGenerateDebrief } from "./guards";
import { FACILITATOR_PROMPT_VERSION } from "./prompts";
import {
  getScenario,
  getScenarioByCallKey,
  listCalls,
  selectScenario,
} from "./scenarios/registry";
import { publicDispatch } from "./scenarios/types";
import type { Scenario } from "./scenarios/types";

const HOUR_MS = 60 * 60 * 1000;
const STALE_DEBRIEF_MS = 3 * 60 * 1000;

function categoryKey(categories: string[]): string {
  return [...new Set(categories)].sort().join(",");
}

async function createSession(
  ctx: MutationCtx,
  profileId: Id<"profiles">,
  scenario: Scenario,
  categories: string[],
  mode: CallMode,
  dedupeKey: string = categoryKey(categories),
) {
  const now = Date.now();
  const recent = await ctx.db
    .query("emsSessions")
    .withIndex("by_profile_started", (q) =>
      q.eq("profileId", profileId).gte("startedAt", now - HOUR_MS),
    )
    .collect();
  // if (recent.length >= EMS_LIMITS.maxStartsPerHour) {
  //   throw new Error(
  //     "You've started several calls recently. Wait a bit before starting another.",
  //   );
  // }
  const active = await ctx.db
    .query("emsSessions")
    .withIndex("by_profile_status", (q) =>
      q.eq("profileId", profileId).eq("status", "active"),
    )
    .collect();
  for (const session of active) {
    await ctx.db.patch(session._id, { status: "abandoned" });
  }
  const latest = await ctx.db
    .query("emsSessions")
    .withIndex("by_profile_started", (q) => q.eq("profileId", profileId))
    .order("desc")
    .take(1);
  const dispatch = publicDispatch(scenario);
  const sessionId = await ctx.db.insert("emsSessions", {
    profileId,
    scenarioId: scenario.id,
    scenarioVersion: scenario.version,
    schemaVersion: scenario.schemaVersion,
    status: "active",
    patientStateId: scenario.initialStateId,
    transportStatus: "none",
    callNumber: (latest[0]?.callNumber ?? 0) + 1,
    categoryKey: dedupeKey,
    categories,
    dispatchChiefComplaint: dispatch.chiefComplaint,
    dispatchLocation: dispatch.location,
    dispatchDemographic: dispatch.demographic,
    dispatchMessage: dispatch.message,
    facilitatorPromptVersion: FACILITATOR_PROMPT_VERSION,
    engineState: JSON.stringify({
      patientStateId: scenario.initialStateId,
      managedBy: mode === "chat" ? "chat" : "realtime",
    }),
    startedAt: now,
    lastActivityAt: now,
    maxDurationMs: EMS_LIMITS.maxCallMs,
    debriefStatus: "none",
    transcriptIncomplete: false,
    realtimeConnectionCount: 0,
    mode,
  });
  if (mode === "chat") {
    await ctx.db.insert("emsTranscriptMessages", {
      sessionId,
      profileId,
      speaker: "facilitator",
      roleLabel: "Dispatch",
      content: dispatch.message,
      createdAt: now,
      sequence: 1,
      providerItemId: "chat-dispatch",
      interrupted: false,
      source: "chat",
    });
  }
  return sessionId;
}

export const calls = query({
  args: {},
  handler: async (ctx) => {
    await getCurrentProfileOrThrow(ctx);
    return listCalls();
  },
});

export const start = mutation({
  args: {
    categories: v.array(v.string()),
    scenarioId: v.optional(v.string()),
    callKey: v.optional(v.string()),
    mode: v.optional(v.union(v.literal("voice"), v.literal("chat"))),
  },
  handler: async (ctx, args) => {
    const profile = await getCurrentProfileOrThrow(ctx);
    const mode: CallMode = args.mode ?? "voice";
    if (args.callKey) {
      const chosen = getScenarioByCallKey(args.callKey);
      if (!chosen) throw new Error("That call is not available.");
      const key = `call:${args.callKey}:${mode}`;
      const active = await ctx.db
        .query("emsSessions")
        .withIndex("by_profile_status", (q) =>
          q.eq("profileId", profile._id).eq("status", "active"),
        )
        .collect();
      const duplicate = active.find(
        (session) =>
          session.categoryKey === key &&
          Date.now() - session.startedAt < EMS_LIMITS.duplicateStartWindowMs,
      );
      if (duplicate) {
        return { kind: "session" as const, sessionId: duplicate._id };
      }
      const sessionId = await createSession(
        ctx,
        profile._id,
        chosen,
        chosen.categories,
        mode,
        key,
      );
      return { kind: "session" as const, sessionId };
    }
    const categories = [
      ...new Set(args.categories.map((item) => item.trim())),
    ].filter(Boolean);
    if (!args.scenarioId && categories.length === 0) {
      return { kind: "empty" as const };
    }
    const key = categoryKey(categories);
    if (!args.scenarioId) {
      const active = await ctx.db
        .query("emsSessions")
        .withIndex("by_profile_status", (q) =>
          q.eq("profileId", profile._id).eq("status", "active"),
        )
        .collect();
      const duplicate = active.find(
        (session) =>
          session.categoryKey === key &&
          Date.now() - session.startedAt < EMS_LIMITS.duplicateStartWindowMs,
      );
      if (duplicate) {
        return { kind: "session" as const, sessionId: duplicate._id };
      }
    }
    const scenario = selectScenario(categories, Math.random, args.scenarioId);
    if (!scenario) {
      if (args.scenarioId) throw new Error("That scenario is not available.");
      return { kind: "empty" as const };
    }
    const sessionId = await createSession(
      ctx,
      profile._id,
      scenario,
      categories,
      mode,
    );
    return { kind: "session" as const, sessionId };
  },
});

export const retry = mutation({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const { profile, session } = await requireOwnedSession(ctx, args.sessionId);
    if (session.status !== "completed" && session.status !== "abandoned") {
      throw new Error("Finish this call before starting it again.");
    }
    const scenario = getScenario(session.scenarioId);
    if (!scenario) throw new Error("That scenario is no longer available.");
    const sessionId = await createSession(
      ctx,
      profile._id,
      scenario,
      session.categories,
      session.mode ?? "voice",
    );
    return { sessionId };
  },
});

function view(session: {
  _id: Id<"emsSessions">;
  status: "active" | "completed" | "abandoned" | "failed";
  callNumber: number;
  startedAt: number;
  completedAt?: number;
  maxDurationMs: number;
  debriefStatus: "none" | "pending" | "ready" | "failed";
  dispatchChiefComplaint: string;
  dispatchLocation: string;
  dispatchDemographic: string;
  dispatchMessage: string;
  transcriptIncomplete: boolean;
  scenarioId: string;
  mode?: CallMode;
}) {
  const diagnosisTitle =
    session.status === "completed"
      ? (getScenario(session.scenarioId)?.title ?? null)
      : null;
  return {
    sessionId: session._id,
    mode: session.mode ?? "voice",
    status: session.status,
    callNumber: session.callNumber,
    startedAt: session.startedAt,
    completedAt: session.completedAt ?? null,
    maxDurationMs: session.maxDurationMs,
    debriefStatus: session.debriefStatus,
    transcriptIncomplete: session.transcriptIncomplete,
    diagnosisTitle,
    dispatch: {
      chiefComplaint: session.dispatchChiefComplaint,
      location: session.dispatchLocation,
      demographic: session.dispatchDemographic,
      message: session.dispatchMessage,
    },
  };
}

export const get = query({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const owned = await findOwnedSession(ctx, args.sessionId);
    if (!owned) return null;
    return view(owned.session);
  },
});

export const list = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const profile = await getCurrentProfileOrThrow(ctx);
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 50);
    const sessions = await ctx.db
      .query("emsSessions")
      .withIndex("by_profile_started", (q) => q.eq("profileId", profile._id))
      .order("desc")
      .take(limit);
    const rows = [];
    for (const session of sessions) {
      const debrief = await ctx.db
        .query("emsDebriefs")
        .withIndex("by_session", (q) => q.eq("sessionId", session._id))
        .unique();
      let overallScore: number | null = null;
      if (debrief?.status === "ready") {
        try {
          const payload = JSON.parse(debrief.payload) as {
            overallScore?: unknown;
          };
          overallScore =
            typeof payload.overallScore === "number"
              ? payload.overallScore
              : null;
        } catch {
          overallScore = null;
        }
      }
      rows.push({
        ...view(session),
        overallScore,
      });
    }
    return rows;
  },
});

export const complete = mutation({
  args: {
    sessionId: v.id("emsSessions"),
    transcriptIncomplete: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSession(ctx, args.sessionId);
    if (session.status === "completed") {
      return { sessionId: session._id, debriefStatus: session.debriefStatus };
    }
    if (session.status !== "active" && session.status !== "abandoned") {
      throw new Error("This call cannot be completed.");
    }
    const generate = shouldGenerateDebrief(session.debriefStatus);
    await ctx.db.patch(session._id, {
      status: "completed",
      completedAt: Date.now(),
      transcriptIncomplete:
        args.transcriptIncomplete ?? session.transcriptIncomplete,
      ...(generate
        ? { debriefStatus: "pending" as const, debriefClaimedAt: 0 }
        : {}),
    });
    if (generate) {
      await ctx.scheduler.runAfter(0, internal.ems.debriefAction.generate, {
        sessionId: session._id,
      });
    }
    return {
      sessionId: session._id,
      debriefStatus: generate ? ("pending" as const) : session.debriefStatus,
    };
  },
});

export const abandon = mutation({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSession(ctx, args.sessionId);
    if (session.status !== "active") return { status: session.status };
    await ctx.db.patch(session._id, { status: "abandoned" });
    return { status: "abandoned" as const };
  },
});

export const retryDebrief = mutation({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSession(ctx, args.sessionId);
    if (session.status !== "completed") {
      throw new Error("Complete the call before requesting an evaluation.");
    }
    const stale =
      session.debriefStatus === "pending" &&
      (session.debriefClaimedAt === undefined ||
        Date.now() - session.debriefClaimedAt > STALE_DEBRIEF_MS);
    if (session.debriefStatus !== "failed" && !stale) {
      return { debriefStatus: session.debriefStatus };
    }
    await ctx.db.patch(session._id, {
      debriefStatus: "pending",
      debriefClaimedAt: 0,
    });
    await ctx.scheduler.runAfter(0, internal.ems.debriefAction.generate, {
      sessionId: session._id,
    });
    return { debriefStatus: "pending" as const };
  },
});
