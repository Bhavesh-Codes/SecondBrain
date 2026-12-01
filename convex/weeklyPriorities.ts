import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { isDateString, weekStart } from "../src/lib/dates";

function checkText(value: string): string {
  const text = value.trim();
  if (text.length === 0 || text.length > 200) {
    throw new Error("Add a short reminder.");
  }
  return text;
}

export const add = mutation({
  args: { weekStart: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (
      !isDateString(args.weekStart) ||
      weekStart(args.weekStart) !== args.weekStart
    ) {
      throw new Error("Invalid week.");
    }
    const items = await ctx.db
      .query("weeklyPriorities")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", args.weekStart),
      )
      .collect();
    const order = items.reduce((max, item) => Math.max(max, item.order + 1), 0);
    return await ctx.db.insert("weeklyPriorities", {
      userId,
      weekStart: args.weekStart,
      text: checkText(args.text),
      done: false,
      order,
    });
  },
});

export const toggle = mutation({
  args: { id: v.id("weeklyPriorities") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.get(args.id);
    if (item === null || item.userId !== userId) {
      throw new Error("Reminder not found.");
    }
    await ctx.db.patch(item._id, { done: !item.done });
  },
});

export const remove = mutation({
  args: { id: v.id("weeklyPriorities") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.get(args.id);
    if (item === null || item.userId !== userId) {
      throw new Error("Reminder not found.");
    }
    await ctx.db.delete(item._id);
  },
});
