import { internalMutation } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import {
  EMS_LIMITS,
  estimateChatCost,
  roundUsd,
  type TokenUsage,
} from "./config";
import { buildSessionInstructions } from "./prompts";
import { getScenario } from "./scenarios/registry";

/**
 * Saves the student's message (when given) and claims the session for one
 * reply. Without content, it replies to the student message already saved,
 * which is how a failed reply is retried.
 */
export const begin = internalMutation({
  args: {
    sessionId: v.id("emsSessions"),
    profileId: v.id("profiles"),
    content: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    instructions: string;
    history: { speaker: "student" | "facilitator"; content: string }[];
    profileId: Id<"profiles">;
  }> => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.profileId !== args.profileId) {
      throw new Error("Not authorized");
    }
    if (session.mode !== "chat") throw new Error("This is not a chat call.");
    if (session.status !== "active") {
      throw new Error("This call is no longer active.");
    }
    const now = Date.now();
    if (now - session.startedAt > session.maxDurationMs) {
      throw new Error("This call has reached the maximum duration.");
    }
    if (
      session.chatPendingAt !== undefined &&
      now - session.chatPendingAt < EMS_LIMITS.chatPendingMs
    ) {
      throw new Error("Wait for the reply before sending another message.");
    }
    const scenario = getScenario(session.scenarioId);
    if (!scenario) throw new Error("This scenario is no longer available.");

    const messages = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_sequence", (q) => q.eq("sessionId", session._id))
      .collect();
    const studentTurns = messages.filter(
      (message) => message.speaker === "student",
    ).length;
    const history = messages.map((message) => ({
      speaker: message.speaker,
      content: message.content,
    }));
    const content = args.content
      ?.trim()
      .slice(0, EMS_LIMITS.maxChatMessageChars);
    if (content) {
      if (studentTurns >= EMS_LIMITS.maxChatTurns) {
        throw new Error(
          "This call has reached its message limit. Complete it to get your debrief.",
        );
      }
      const sequence = (messages.at(-1)?.sequence ?? 0) + 1;
      await ctx.db.insert("emsTranscriptMessages", {
        sessionId: session._id,
        profileId: session.profileId,
        speaker: "student",
        roleLabel: "Student",
        content,
        createdAt: now,
        sequence,
        providerItemId: `chat-student-${sequence}`,
        interrupted: false,
        source: "chat",
      });
      history.push({ speaker: "student", content });
    }
    if (history.at(-1)?.speaker !== "student") {
      throw new Error("There is no message waiting for a reply.");
    }
    await ctx.db.patch(session._id, {
      chatPendingAt: now,
      lastActivityAt: now,
    });
    return {
      instructions: buildSessionInstructions(scenario, "chat"),
      history,
      profileId: session.profileId,
    };
  },
});

export const finish = internalMutation({
  args: {
    sessionId: v.id("emsSessions"),
    content: v.string(),
    responseId: v.string(),
    model: v.string(),
    usage: v.union(
      v.null(),
      v.object({
        inputTextTokens: v.number(),
        outputTextTokens: v.number(),
        cachedTextTokens: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) return;
    const now = Date.now();
    await ctx.db.patch(session._id, {
      chatPendingAt: undefined,
      lastActivityAt: now,
    });
    if (args.usage) {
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
        kind: "chat",
        model: args.model,
        providerEventId: `chat:${args.responseId}`.slice(0, 160),
        ...usage,
        estimatedCostUsd: roundUsd(estimateChatCost(usage)),
        createdAt: now,
      });
    }
    // The student may have completed or left the call while the reply was in
    // flight. Usage is still recorded above; the reply is not.
    if (session.status !== "active") return;
    const content = args.content.trim();
    if (!content) return;
    const last = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_sequence", (q) => q.eq("sessionId", session._id))
      .order("desc")
      .take(1);
    await ctx.db.insert("emsTranscriptMessages", {
      sessionId: session._id,
      profileId: session.profileId,
      speaker: "facilitator",
      roleLabel: "Facilitator",
      content: content.slice(0, 8000),
      createdAt: now,
      sequence: (last[0]?.sequence ?? 0) + 1,
      providerItemId: `chat-${args.responseId}`.slice(0, 120),
      interrupted: false,
      source: "chat",
    });
  },
});

export const release = internalMutation({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) return;
    await ctx.db.patch(session._id, { chatPendingAt: undefined });
  },
});
