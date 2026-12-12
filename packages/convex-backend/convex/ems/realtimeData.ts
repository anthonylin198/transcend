import { internalMutation } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import { EMS_LIMITS } from "./config";
import { buildResumeContext, buildSessionInstructions } from "./prompts";
import { getScenario } from "./scenarios/registry";

export const reserve = internalMutation({
  args: {
    sessionId: v.id("emsSessions"),
    profileId: v.id("profiles"),
    dispatchDelivered: v.boolean(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    mode: "dispatch" | "resume";
    instructions: string;
    resumeContext: string | null;
    profileId: Id<"profiles">;
  }> => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.profileId !== args.profileId) {
      throw new Error("Not authorized");
    }
    if (session.status !== "active") {
      throw new Error("This call is no longer active");
    }
    if (session.mode === "chat") {
      throw new Error("This is a chat call. Voice is not available.");
    }
    if (Date.now() - session.startedAt > session.maxDurationMs) {
      throw new Error("This call has reached the maximum duration");
    }
    if (session.realtimeConnectionCount >= EMS_LIMITS.maxRealtimeConnections) {
      throw new Error(
        "This call has reconnected too many times. Complete it and start another.",
      );
    }
    await ctx.db.patch(session._id, {
      realtimeConnectionCount: session.realtimeConnectionCount + 1,
      lastActivityAt: Date.now(),
    });
    const scenario = getScenario(session.scenarioId);
    if (!scenario) throw new Error("This scenario is no longer available.");
    const messages = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_sequence", (q) => q.eq("sessionId", session._id))
      .order("desc")
      .take(8);
    const mode: "dispatch" | "resume" = args.dispatchDelivered
      ? "resume"
      : "dispatch";
    return {
      mode,
      instructions: buildSessionInstructions(scenario),
      resumeContext:
        mode === "resume"
          ? buildResumeContext(
              messages.reverse().map((message) => ({
                speaker: message.speaker,
                content: message.content,
              })),
            )
          : null,
      profileId: session.profileId,
    };
  },
});

export const release = internalMutation({
  args: {
    sessionId: v.id("emsSessions"),
    profileId: v.id("profiles"),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.profileId !== args.profileId) return;
    if (session.realtimeConnectionCount <= 0) return;
    await ctx.db.patch(session._id, {
      realtimeConnectionCount: session.realtimeConnectionCount - 1,
    });
  },
});
