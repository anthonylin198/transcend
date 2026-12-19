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
import { responseText, safetyIdentifier } from "./openai";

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
        mode: claimed.mode,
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
