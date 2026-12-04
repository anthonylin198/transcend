import { mutation } from "../_generated/server";
import { v } from "convex/values";
import { getCurrentProfileOrThrow } from "../lib/currentProfile";
import { normalizePounds } from "../weightLogs/setWeightLog";

const MAX_LIFT_NAME_LENGTH = 40;

export function normalizeLiftName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) {
    throw new Error("Enter a lift");
  }
  if (name.length > MAX_LIFT_NAME_LENGTH) {
    throw new Error("Lift name is too long");
  }
  return name;
}

export function liftNameKey(name: string) {
  return name.toLowerCase();
}

export const setLiftMax = mutation({
  args: {
    liftMaxId: v.optional(v.id("liftMaxes")),
    name: v.string(),
    pounds: v.number(),
  },
  handler: async (ctx, args) => {
    const name = normalizeLiftName(args.name);
    const pounds = normalizePounds(args.pounds);
    const profile = await getCurrentProfileOrThrow(ctx);
    const key = liftNameKey(name);
    const maxes = await ctx.db
      .query("liftMaxes")
      .withIndex("by_profile_id", (q) => q.eq("profileId", profile._id))
      .collect();
    const sameName = maxes.find((max) => liftNameKey(max.name) === key);
    const now = Date.now();

    if (args.liftMaxId) {
      const current = await ctx.db.get(args.liftMaxId);
      if (!current || current.profileId !== profile._id) {
        throw new Error("1-rep max not found");
      }
      if (sameName && sameName._id !== current._id) {
        throw new Error("You already have a 1-rep max for this lift");
      }
      await ctx.db.patch(current._id, { name, pounds, updatedAt: now });
      return current._id;
    }

    if (sameName) {
      await ctx.db.patch(sameName._id, { name, pounds, updatedAt: now });
      return sameName._id;
    }

    return await ctx.db.insert("liftMaxes", {
      profileId: profile._id,
      name,
      pounds,
      createdAt: now,
      updatedAt: now,
    });
  },
});
