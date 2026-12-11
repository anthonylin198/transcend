import { mutation, query } from "../_generated/server";
import { v } from "convex/values";
import { findOwnedSession, requireOwnedSession } from "./access";
import { assertAcceptsClinicalActions, assertWithinDuration } from "./guards";

export const list = query({
  args: { sessionId: v.id("emsSessions") },
  handler: async (ctx, args) => {
    const owned = await findOwnedSession(ctx, args.sessionId);
    if (!owned) return [];
    const messages = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_sequence", (q) =>
        q.eq("sessionId", args.sessionId),
      )
      .collect();
    const session = owned.session;
    return messages.map((message) => ({
      id: message._id,
      sessionId: session._id,
      scenarioId: session.scenarioId,
      scenarioVersion: session.scenarioVersion,
      sessionStatus: session.status,
      facilitatorPromptVersion: session.facilitatorPromptVersion ?? null,
      speaker: message.speaker,
      roleLabel: message.roleLabel,
      content: message.content,
      createdAt: message.createdAt,
      sequence: message.sequence,
      providerItemId: message.providerItemId,
      interrupted: message.interrupted,
      source: message.source,
    }));
  },
});

export const append = mutation({
  args: {
    sessionId: v.id("emsSessions"),
    speaker: v.union(v.literal("student"), v.literal("facilitator")),
    roleLabel: v.string(),
    content: v.string(),
    providerItemId: v.string(),
    interrupted: v.boolean(),
    source: v.string(),
    partial: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedSession(ctx, args.sessionId);
    assertAcceptsClinicalActions(session.status);
    assertWithinDuration(session.startedAt, session.maxDurationMs, Date.now());
    const content = args.content.trim().slice(0, 8000);
    if (!content || !args.providerItemId.trim()) return { saved: false };
    const existing = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_item", (q) =>
        q
          .eq("sessionId", session._id)
          .eq("providerItemId", args.providerItemId),
      )
      .unique();
    if (existing) {
      if (args.partial) return { saved: false, duplicate: true };
      await ctx.db.patch(existing._id, {
        content,
        interrupted: args.interrupted,
        roleLabel: args.roleLabel.slice(0, 40) || existing.roleLabel,
        source: args.source.slice(0, 40),
      });
      await ctx.db.patch(session._id, { lastActivityAt: Date.now() });
      return { saved: true, duplicate: true };
    }
    const last = await ctx.db
      .query("emsTranscriptMessages")
      .withIndex("by_session_sequence", (q) => q.eq("sessionId", session._id))
      .order("desc")
      .take(1);
    await ctx.db.insert("emsTranscriptMessages", {
      sessionId: session._id,
      profileId: session.profileId,
      speaker: args.speaker,
      roleLabel: (args.roleLabel || args.speaker).slice(0, 40),
      content,
      createdAt: Date.now(),
      sequence: (last[0]?.sequence ?? 0) + 1,
      providerItemId: args.providerItemId.slice(0, 120),
      interrupted: args.interrupted,
      source: args.source.slice(0, 40),
    });
    await ctx.db.patch(session._id, { lastActivityAt: Date.now() });
    return { saved: true, duplicate: false };
  },
});
