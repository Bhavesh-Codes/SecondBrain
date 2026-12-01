import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { isDateString } from "../src/lib/dates";
import {
  experimentKindValidator,
  levelValidator,
  milestoneValidator,
  pillarValidator,
  taskStatusValidator,
} from "./validators";
import type { Id } from "./_generated/dataModel";

const MAX_TITLE = 200;
const MAX_TEXT = 1000;

function cleanText(value: string, label: string, max: number): string {
  const text = value.trim();
  if (text.length === 0) {
    throw new Error(`${label} cannot be empty.`);
  }
  if (text.length > max) {
    throw new Error(`${label} is limited to ${max} characters.`);
  }
  return text;
}

async function ownDeadline(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"deadlines">,
) {
  const row = await ctx.db.get(id);
  if (row === null || row.userId !== userId) {
    throw new Error("Deadline not found.");
  }
  return row;
}

async function ownExperiment(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"experiments">,
) {
  const row = await ctx.db.get(id);
  if (row === null || row.userId !== userId) {
    throw new Error("Experiment not found.");
  }
  return row;
}

/** One subscription for the Goals screen. */
export const goalsBundle = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const settings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const primaryGoal = await ctx.db
      .query("primaryGoal")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const deadlines = await ctx.db
      .query("deadlines")
      .withIndex("by_user_due", (q) => q.eq("userId", userId))
      .collect();
    const experiments = await ctx.db
      .query("experiments")
      .withIndex("by_user_kind", (q) => q.eq("userId", userId))
      .collect();

    return {
      userId,
      settings,
      primaryGoal,
      deadlines,
      experiments,
    };
  },
});

export const addDeadline = mutation({
  args: {
    title: v.string(),
    pillar: pillarValidator,
    dueDate: v.string(),
    importance: levelValidator,
    urgency: levelValidator,
    milestones: v.optional(v.array(milestoneValidator)),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const title = cleanText(args.title, "Title", MAX_TITLE);
    if (!isDateString(args.dueDate)) {
      throw new Error("Choose a due date.");
    }
    const milestones = args.milestones?.map((m) => ({
      id: cleanText(m.id, "Milestone ID", 100),
      text: cleanText(m.text, "Milestone", MAX_TITLE),
      done: m.done,
      ...(m.status === undefined ? {} : { status: m.status }),
    }));
    return await ctx.db.insert("deadlines", {
      userId,
      title,
      pillar: args.pillar,
      dueDate: args.dueDate,
      importance: args.importance,
      urgency: args.urgency,
      done: false,
      ...(milestones && milestones.length > 0 ? { milestones } : {}),
    });
  },
});

export const addMilestone = mutation({
  args: {
    id: v.id("deadlines"),
    milestoneId: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDeadline(ctx, userId, args.id);
    const existing = row.milestones ?? [];
    await ctx.db.patch(row._id, {
      milestones: [
        ...existing,
        {
          id: cleanText(args.milestoneId, "Milestone ID", 100),
          text: cleanText(args.text, "Milestone", MAX_TITLE),
          done: false,
        },
      ],
    });
  },
});

export const toggleMilestone = mutation({
  args: { id: v.id("deadlines"), milestoneId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDeadline(ctx, userId, args.id);
    const existing = row.milestones ?? [];
    await ctx.db.patch(row._id, {
      milestones: existing.map((m) => {
        if (m.id !== args.milestoneId) {
          return m;
        }
        const done = !m.done;
        return {
          ...m,
          done,
          ...(m.status !== undefined
            ? { status: done ? ("done" as const) : ("not_started" as const) }
            : {}),
        };
      }),
    });
  },
});

export const setMilestoneStatus = mutation({
  args: {
    id: v.id("deadlines"),
    milestoneId: v.string(),
    status: taskStatusValidator,
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDeadline(ctx, userId, args.id);
    const existing = row.milestones ?? [];
    await ctx.db.patch(row._id, {
      milestones: existing.map((m) =>
        m.id === args.milestoneId
          ? {
              ...m,
              status: args.status,
              done: args.status === "done",
            }
          : m,
      ),
    });
  },
});

export const removeMilestone = mutation({
  args: { id: v.id("deadlines"), milestoneId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDeadline(ctx, userId, args.id);
    const existing = row.milestones ?? [];
    await ctx.db.patch(row._id, {
      milestones: existing.filter((m) => m.id !== args.milestoneId),
    });
  },
});

export const toggleDeadlineDone = mutation({
  args: { id: v.id("deadlines") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDeadline(ctx, userId, args.id);
    await ctx.db.patch(row._id, { done: !row.done });
  },
});

export const removeDeadline = mutation({
  args: { id: v.id("deadlines") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDeadline(ctx, userId, args.id);
    await ctx.db.delete(row._id);
  },
});

export const addExperiment = mutation({
  args: { kind: experimentKindValidator, text: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    return await ctx.db.insert("experiments", {
      userId,
      kind: args.kind,
      text: cleanText(args.text, "Experiment", MAX_TEXT),
    });
  },
});

export const removeExperiment = mutation({
  args: { id: v.id("experiments") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownExperiment(ctx, userId, args.id);
    await ctx.db.delete(row._id);
  },
});
