import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { recomputeDayScore } from "./lib/scores";
import { isDateString, parseTimeToMinutes } from "../src/lib/dates";

function validTime(value: string | undefined): string | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }
  if (parseTimeToMinutes(value) === null) {
    throw new Error("Start time must be a valid HH:MM time.");
  }
  return value;
}

export const set = mutation({
  args: {
    targetDate: v.string(),
    title: v.string(),
    startTime: v.optional(v.union(v.string(), v.null())),
    alarmSet: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.targetDate)) {
      throw new Error("Invalid target date.");
    }
    const title = args.title.trim();
    if (title.length === 0 || title.length > 200) {
      throw new Error("Give tomorrow's task a title.");
    }
    const startTime = validTime(args.startTime ?? undefined);
    const existing = await ctx.db
      .query("tomorrowLocks")
      .withIndex("by_user_target", (q) =>
        q.eq("userId", userId).eq("targetDate", args.targetDate),
      )
      .first();
    const fields = {
      title,
      ...(startTime === undefined ? {} : { startTime }),
      alarmSet: args.alarmSet,
    };
    if (existing !== null) {
      await ctx.db.patch(existing._id, {
        ...fields,
        ...(startTime === undefined ? { startTime: undefined } : {}),
        scheduledTaskId: undefined,
      });
      return existing._id;
    }
    return await ctx.db.insert("tomorrowLocks", {
      userId,
      targetDate: args.targetDate,
      title,
      ...(startTime === undefined ? {} : { startTime }),
      alarmSet: args.alarmSet,
      pillar: "career",
      points: 8,
    });
  },
});

export const clear = mutation({
  args: { targetDate: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const lock = await ctx.db
      .query("tomorrowLocks")
      .withIndex("by_user_target", (q) =>
        q.eq("userId", userId).eq("targetDate", args.targetDate),
      )
      .first();
    if (lock !== null && lock.scheduledTaskId === undefined) {
      await ctx.db.delete(lock._id);
    }
  },
});

/** One tap turns today's pinned lock into a scheduled task. */
export const scheduleIntoToday = mutation({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.today)) {
      throw new Error("Invalid date.");
    }
    const lock = await ctx.db
      .query("tomorrowLocks")
      .withIndex("by_user_target", (q) =>
        q.eq("userId", userId).eq("targetDate", args.today),
      )
      .first();
    if (lock === null || lock.scheduledTaskId !== undefined) {
      return null;
    }

    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).eq("date", args.today),
      )
      .collect();
    const order = tasks.reduce((max, task) => Math.max(max, task.order + 1), 0);
    const taskId = await ctx.db.insert("tasks", {
      userId,
      date: args.today,
      title: lock.title,
      pillar: lock.pillar,
      points: lock.points,
      ...(lock.startTime === undefined ? {} : { startTime: lock.startTime }),
      alarmSet: lock.alarmSet,
      status: "not_started",
      order,
      focusSeconds: 0,
    });
    await ctx.db.patch(lock._id, { scheduledTaskId: taskId });
    await recomputeDayScore(ctx, userId, args.today);
    return taskId;
  },
});

/** Unscheduled locks from earlier days disappear on their own. */
export const expirePast = mutation({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.today)) {
      throw new Error("Invalid date.");
    }
    const past = await ctx.db
      .query("tomorrowLocks")
      .withIndex("by_user_target", (q) =>
        q.eq("userId", userId).lt("targetDate", args.today),
      )
      .collect();
    let removed = 0;
    for (const lock of past) {
      if (lock.scheduledTaskId === undefined) {
        await ctx.db.delete(lock._id);
        removed += 1;
      }
    }
    return removed;
  },
});
