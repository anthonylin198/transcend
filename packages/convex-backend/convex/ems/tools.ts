import { mutation } from "../_generated/server";
import { v } from "convex/values";
import { requireOwnedSession } from "./access";
import { applyTool, createEngineState, type EngineState } from "./engine";
import { assertAcceptsClinicalActions, assertWithinDuration } from "./guards";
import { getScenario } from "./scenarios/registry";

function readState(raw: string, scenarioId: string): EngineState {
  try {
    const parsed = JSON.parse(raw) as EngineState;
    if (parsed && Array.isArray(parsed.actions) && parsed.patientStateId) {
      return parsed;
    }
  } catch {
    // Fall through to a fresh state if an old document is unreadable.
  }
  const scenario = getScenario(scenarioId);
  if (!scenario) throw new Error("This scenario is no longer available.");
  return createEngineState(scenario);
}

export const execute = mutation({
  args: {
    sessionId: v.id("emsSessions"),
    toolCallId: v.string(),
    name: v.string(),
    arguments: v.any(),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSession(ctx, args.sessionId);
    assertAcceptsClinicalActions(session.status);
    assertWithinDuration(session.startedAt, session.maxDurationMs, Date.now());
    const toolCallId = args.toolCallId.trim().slice(0, 120);
    if (!toolCallId) throw new Error("Missing tool call id.");
    const existing = await ctx.db
      .query("emsEvents")
      .withIndex("by_session_tool", (q) =>
        q.eq("sessionId", session._id).eq("toolCallId", toolCallId),
      )
      .unique();
    if (existing) {
      const stored = JSON.parse(existing.payload) as { result?: unknown };
      return {
        result: stored.result ?? { error: "Stored tool result was empty." },
      };
    }
    const scenario = getScenario(session.scenarioId);
    if (!scenario) throw new Error("This scenario is no longer available.");
    const outcome = applyTool(
      scenario,
      readState(session.engineState, scenario.id),
      {
        toolCallId,
        name: args.name.slice(0, 80),
        arguments: args.arguments,
      },
    );
    const payload = JSON.stringify({
      name: args.name,
      arguments: args.arguments,
      result: outcome.result,
    }).slice(0, 20_000);
    await ctx.db.insert("emsEvents", {
      sessionId: session._id,
      profileId: session.profileId,
      eventType: args.name.slice(0, 80),
      toolCallId,
      payload,
      createdAt: Date.now(),
    });
    await ctx.db.patch(session._id, {
      engineState: JSON.stringify(outcome.state),
      patientStateId: outcome.state.patientStateId,
      transportStatus: outcome.state.transportStatus,
      lastActivityAt: Date.now(),
    });
    return { result: outcome.result };
  },
});
