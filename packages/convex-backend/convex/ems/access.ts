import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { getCurrentProfileOrThrow } from "../lib/currentProfile";
import { sessionBelongsTo } from "./guards";

type Ctx = QueryCtx | MutationCtx;

export async function findOwnedSession(ctx: Ctx, sessionId: Id<"emsSessions">) {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user_id", (q) => q.eq("userId", userId))
    .unique();
  if (!profile) return null;
  const session = await ctx.db.get(sessionId);
  if (!sessionBelongsTo(session, profile._id)) return null;
  return { profile, session: session as Doc<"emsSessions"> };
}

export async function requireOwnedSession(
  ctx: Ctx,
  sessionId: Id<"emsSessions">,
) {
  const owned = await findOwnedSession(ctx, sessionId);
  if (!owned) {
    await getCurrentProfileOrThrow(ctx);
    throw new Error("Not authorized");
  }
  return owned;
}
