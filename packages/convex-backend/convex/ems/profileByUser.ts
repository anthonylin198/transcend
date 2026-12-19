import { internalQuery } from "../_generated/server";
import { v } from "convex/values";

export const get = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user_id", (q) => q.eq("userId", args.userId))
      .unique();
    if (!profile) return null;
    return { profileId: profile._id };
  },
});
