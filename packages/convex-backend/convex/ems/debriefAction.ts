import { internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { v } from "convex/values";
import { debriefModel, parseTextUsage } from "./config";
import {
  buildDebriefRequest,
  DEBRIEF_JSON_SCHEMA,
  validateDebrief,
  withEvaluationLimits,
} from "./evaluation";
import { getScenario } from "./scenarios/registry";

function responseText(data: unknown): string {
  if (typeof data !== "object" || data === null) {
    throw new Error("The evaluation response was empty.");
  }
  const record = data as Record<string, unknown>;
  if (typeof record.output_text === "string" && record.output_text.trim()) {
    return record.output_text;
  }
  const chunks: string[] = [];
  if (Array.isArray(record.output)) {
    for (const item of record.output) {
      if (typeof item !== "object" || item === null) continue;
      const content = (item as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const part of content) {
        if (
          typeof part === "object" &&
          part !== null &&
          typeof (part as { text?: unknown }).text === "string"
        ) {
          chunks.push((part as { text: string }).text);
        }
      }
    }
  }
  if (chunks.length === 0) {
    throw new Error("The evaluation did not include a result.");
  }
  return chunks.join("");
}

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

async function requestEvaluation(
  apiKey: string,
  model: string,
  instructions: string,
  input: string,
  profileId: string,
  correction?: string,
) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "OpenAI-Safety-Identifier": await safetyIdentifier(profileId),
    },
    body: JSON.stringify({
      model,
      store: false,
      temperature: 0.2,
      max_output_tokens: 4000,
      input: [
        { role: "system", content: instructions },
        {
          role: "user",
          content: correction
            ? `${input}\n\nFix this validation error: ${correction}`
            : input,
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "ems_debrief",
          strict: true,
          schema: DEBRIEF_JSON_SCHEMA,
        },
      },
    }),
  });
  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    const error = data.error as { message?: string } | undefined;
    throw new Error(
      error?.message
        ? `Evaluation failed. ${error.message.slice(0, 240)}`
        : "Evaluation failed.",
    );
  }
  return { text: responseText(data), usage: parseTextUsage(data.usage) };
}

export const generate = internalAction({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const claimed = await ctx.runMutation(internal.ems.debrief.claim, {
      sessionId: args.sessionId,
    });
    if (!claimed) return;
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      await ctx.runMutation(internal.ems.debrief.fail, {
        sessionId: args.sessionId,
        message:
          "Set OPENAI_API_KEY on the Convex deployment to generate evaluations.",
      });
      return;
    }
    const scenario = getScenario(claimed.scenarioId);
    if (!scenario) {
      await ctx.runMutation(internal.ems.debrief.fail, {
        sessionId: args.sessionId,
        message: "The scenario for this call is no longer available.",
      });
      return;
    }
    const model = debriefModel();
    const request = buildDebriefRequest({
      scenario,
      transcript: claimed.transcript,
      events: claimed.events,
      engine: claimed.engine,
      transcriptIncomplete: claimed.transcriptIncomplete,
    });
    try {
      let result = await requestEvaluation(
        apiKey,
        model,
        request.instructions,
        request.input,
        claimed.profileId,
      );
      let debrief;
      try {
        debrief = validateDebrief(JSON.parse(result.text));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Invalid evaluation";
        result = await requestEvaluation(
          apiKey,
          model,
          request.instructions,
          request.input,
          claimed.profileId,
          message,
        );
        debrief = validateDebrief(JSON.parse(result.text));
      }
      debrief = withEvaluationLimits(debrief, {
        transcriptIncomplete: claimed.transcriptIncomplete,
      });
      await ctx.runMutation(internal.ems.debrief.save, {
        sessionId: args.sessionId,
        model,
        payload: JSON.stringify(debrief),
        usage: {
          inputTextTokens: result.usage?.inputTextTokens ?? 0,
          outputTextTokens: result.usage?.outputTextTokens ?? 0,
          cachedTextTokens: result.usage?.cachedTextTokens ?? 0,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Evaluation failed.";
      await ctx.runMutation(internal.ems.debrief.fail, {
        sessionId: args.sessionId,
        message,
      });
    }
  },
});
