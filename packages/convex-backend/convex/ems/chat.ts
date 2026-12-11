import { action } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { chatModel, chatReasoningEffort, parseTextUsage } from "./config";
import { responseText, safetyIdentifier } from "./openai";

/**
 * Sends one typed student turn and saves the instructor's reply. Leave
 * content out to retry the reply to the last saved student message.
 */
export const send = action({
  args: {
    sessionId: v.id("emsSessions"),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ ok: true }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const profile: { profileId: Id<"profiles"> } | null = await ctx.runQuery(
      internal.ems.profileByUser.get,
      { userId },
    );
    if (!profile) throw new Error("Profile not initialized");
    const turn: {
      instructions: string;
      history: { speaker: "student" | "facilitator"; content: string }[];
      profileId: Id<"profiles">;
    } = await ctx.runMutation(internal.ems.chatData.begin, {
      sessionId: args.sessionId,
      profileId: profile.profileId,
      content: args.content,
    });
    try {
      const apiKey = process.env.OPENAI_API_KEY?.trim();
      if (!apiKey) {
        throw new Error(
          "Chat calls are not configured. Set OPENAI_API_KEY on the Convex deployment.",
        );
      }
      const model = chatModel();
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "OpenAI-Safety-Identifier": await safetyIdentifier(turn.profileId),
        },
        body: JSON.stringify({
          model,
          store: false,
          instructions: turn.instructions,
          input: turn.history.map((message) => ({
            role: message.speaker === "student" ? "user" : "assistant",
            content: message.content,
          })),
          reasoning: { effort: chatReasoningEffort() },
          max_output_tokens: 2000,
          prompt_cache_key: `ems-chat:${args.sessionId}`,
        }),
      });
      const data = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        const error = data.error as { message?: string } | undefined;
        throw new Error(
          error?.message
            ? `The instructor could not reply. ${error.message.slice(0, 240)}`
            : "The instructor could not reply.",
        );
      }
      const usage = parseTextUsage(data.usage);
      await ctx.runMutation(internal.ems.chatData.finish, {
        sessionId: args.sessionId,
        content: responseText(data),
        responseId:
          typeof data.id === "string" ? data.id : `local-${Date.now()}`,
        model,
        usage: usage
          ? {
              inputTextTokens: usage.inputTextTokens,
              outputTextTokens: usage.outputTextTokens,
              cachedTextTokens: usage.cachedTextTokens,
            }
          : null,
      });
      return { ok: true };
    } catch (error) {
      await ctx.runMutation(internal.ems.chatData.release, {
        sessionId: args.sessionId,
      });
      throw error;
    }
  },
});
