import { action } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import {
  EMS_LIMITS,
  REALTIME_TURN_DETECTION,
  realtimeModel,
  transcriptionModel,
} from "./config";
import { EMS_TOOLS, FACILITATOR_VOICE } from "./prompts";

async function safetyIdentifier(profileId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`callready:${profileId}`),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

export const mint = action({
  args: {
    sessionId: v.id("emsSessions"),
    dispatchDelivered: v.boolean(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    value: string;
    expiresAt: number | null;
    mode: "dispatch" | "resume";
    resumeContext: string | null;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const profile: { profileId: Id<"profiles"> } | null = await ctx.runQuery(
      internal.ems.profileByUser.get,
      { userId },
    );
    if (!profile) throw new Error("Profile not initialized");
    const reserved: {
      mode: "dispatch" | "resume";
      instructions: string;
      resumeContext: string | null;
      profileId: Id<"profiles">;
    } = await ctx.runMutation(internal.ems.realtimeData.reserve, {
      sessionId: args.sessionId,
      profileId: profile.profileId,
      dispatchDelivered: args.dispatchDelivered,
    });
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      await ctx.runMutation(internal.ems.realtimeData.release, {
        sessionId: args.sessionId,
        profileId: profile.profileId,
      });
      throw new Error(
        "Voice sessions are not configured. Set OPENAI_API_KEY on the Convex deployment.",
      );
    }
    try {
      const response = await fetch(
        "https://api.openai.com/v1/realtime/client_secrets",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "OpenAI-Safety-Identifier": await safetyIdentifier(
              profile.profileId,
            ),
          },
          body: JSON.stringify({
            expires_after: {
              anchor: "created_at",
              seconds: EMS_LIMITS.clientSecretTtlSeconds,
            },
            session: {
              type: "realtime",
              model: realtimeModel(),
              instructions: reserved.instructions,
              tools: EMS_TOOLS,
              tool_choice: "auto",
              max_output_tokens: EMS_LIMITS.maxOutputTokens,
              truncation: { type: "retention_ratio", retention_ratio: 0.8 },
              audio: {
                input: {
                  transcription: {
                    model: transcriptionModel(),
                    language: "en",
                    prompt:
                      "Emergency medical services training. The speaker is an EMT student. Expect BSI, PPE, OPQRST, SAMPLE, AVPU, GCS, SpO2, non-rebreather, albuterol, ALS, BLS, PERRL, capillary refill, wheezing, and tripod.",
                  },
                  turn_detection: REALTIME_TURN_DETECTION,
                },
                output: { voice: FACILITATOR_VOICE },
              },
            },
          }),
        },
      );
      const data = (await response.json()) as {
        value?: unknown;
        expires_at?: unknown;
        error?: { message?: string };
      };
      if (!response.ok || typeof data.value !== "string") {
        const detail =
          typeof data.error?.message === "string" ? data.error.message : "";
        throw new Error(
          detail
            ? `Could not start the voice session. ${detail.slice(0, 240)}`
            : "Could not start the voice session.",
        );
      }
      return {
        value: data.value,
        expiresAt: typeof data.expires_at === "number" ? data.expires_at : null,
        mode: reserved.mode,
        resumeContext: reserved.resumeContext,
      };
    } catch (error) {
      await ctx.runMutation(internal.ems.realtimeData.release, {
        sessionId: args.sessionId,
        profileId: profile.profileId,
      });
      throw error;
    }
  },
});
