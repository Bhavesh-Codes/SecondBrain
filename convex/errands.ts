import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./lib/auth";

export const add = mutation({
  args: { text: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const text = args.text.trim();
    if (text.length === 0 || text.length > 200) {
      throw new Error("Add a short errand.");
    }
    return await ctx.db.insert("errands", {
      userId,
      text,
      done: false,
      createdAt: Date.now(),
    });
  },
});

export const toggle = mutation({
  args: { id: v.id("errands") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const errand = await ctx.db.get(args.id);
    if (errand === null || errand.userId !== userId) {
      throw new Error("Errand not found.");
    }
    const done = !errand.done;
    await ctx.db.patch(errand._id, {
      done,
      completedAt: done ? Date.now() : undefined,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("errands") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const errand = await ctx.db.get(args.id);
    if (errand === null || errand.userId !== userId) {
      throw new Error("Errand not found.");
    }
    await ctx.db.delete(errand._id);
  },
});
