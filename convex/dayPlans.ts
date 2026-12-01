import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { isDateString } from "../src/lib/dates";

export const setFreeHours = mutation({
  args: { date: v.string(), freeHours: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.date)) {
      throw new Error("Invalid date.");
    }
    if (
      !Number.isFinite(args.freeHours) ||
      args.freeHours < 0 ||
      args.freeHours > 24
    ) {
      throw new Error("Free hours must be between 0 and 24.");
    }
    const existing = await ctx.db
      .query("dayPlans")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).eq("date", args.date),
      )
      .first();
    if (existing !== null) {
      await ctx.db.patch(existing._id, { freeHours: args.freeHours });
      return existing._id;
    }
    return await ctx.db.insert("dayPlans", {
      userId,
      date: args.date,
      freeHours: args.freeHours,
    });
  },
});
