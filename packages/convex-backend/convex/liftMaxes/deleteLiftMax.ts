import { mutation } from "../_generated/server";
import { v } from "convex/values";
import { getCurrentProfileOrThrow } from "../lib/currentProfile";

export const deleteLiftMax = mutation({
  args: {
    liftMaxId: v.id("liftMaxes"),
  },
  handler: async (ctx, args) => {
    const profile = await getCurrentProfileOrThrow(ctx);
    const liftMax = await ctx.db.get(args.liftMaxId);
    if (!liftMax || liftMax.profileId !== profile._id) {
      throw new Error("1-rep max not found");
    }

    await ctx.db.delete(liftMax._id);
  },
});
