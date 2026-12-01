import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { recomputeDayScore } from "./lib/scores";
import {
  addDays,
  isDateString,
  nextWeekStart,
  weekStart,
} from "../src/lib/dates";
import { POINTS_PER_WEEK, WIN_MIN_POINTS } from "../src/lib/config";

const MAX_REVIEW_LENGTH = 2000;

function cleanWeekStart(value: string): string {
  if (!isDateString(value)) {
    throw new Error("Invalid week.");
  }
  return weekStart(value);
}

function cleanReviewText(value: string, label: string): string {
  const text = value.trim();
  if (text.length > MAX_REVIEW_LENGTH) {
    throw new Error(`${label} is limited to ${MAX_REVIEW_LENGTH} characters.`);
  }
  return text;
}

/** Everything the Weekly screen needs for one Monday–Sunday week. */
export const weekBundle = query({
  args: { weekStartDate: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.weekStartDate)) {
      throw new Error("Invalid week.");
    }
    const start = weekStart(args.weekStartDate);
    const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));

    const settings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    const perDay = await Promise.all(
      days.map((date) =>
        ctx.db
          .query("tasks")
          .withIndex("by_user_date", (q) =>
            q.eq("userId", userId).eq("date", date),
          )
          .collect(),
      ),
    );
    const tasks = perDay
      .flat()
      .sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1));

    const dayScores = await ctx.db
      .query("dayScores")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", start),
      )
      .collect();

    const review = await ctx.db
      .query("weekReviews")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", start),
      )
      .first();

    const weeklyPriorities = await ctx.db
      .query("weeklyPriorities")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", start),
      )
      .collect();

    const nextStart = nextWeekStart(start);
    const nextWeekPriorities = await ctx.db
      .query("weeklyPriorities")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", nextStart),
      )
      .collect();

    return {
      userId,
      weekStart: start,
      days,
      settings,
      tasks,
      dayScores,
      review,
      weeklyPriorities: weeklyPriorities.sort((a, b) => a.order - b.order),
      nextWeekPriorities: nextWeekPriorities.sort((a, b) => a.order - b.order),
    };
  },
});

/** One row per week with tasks or a written review, newest first. */
export const reviewLog = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const scores = await ctx.db
      .query("dayScores")
      .withIndex("by_user_date", (q) => q.eq("userId", userId))
      .collect();
    const reviews = await ctx.db
      .query("weekReviews")
      .withIndex("by_user_week", (q) => q.eq("userId", userId))
      .collect();

    const totals = new Map<string, number>();
    for (const row of scores) {
      totals.set(row.weekStart, (totals.get(row.weekStart) ?? 0) + row.score);
    }
    const reviewByWeek = new Map(reviews.map((row) => [row.weekStart, row]));

    const weeks = new Set<string>([...totals.keys(), ...reviewByWeek.keys()]);
    return [...weeks]
      .sort((a, b) => (a < b ? 1 : -1))
      .map((week) => {
        const points = Math.min(POINTS_PER_WEEK, totals.get(week) ?? 0);
        const review = reviewByWeek.get(week);
        return {
          weekStart: week,
          points,
          percentage: Math.round((points / POINTS_PER_WEEK) * 1000) / 10,
          win: points >= WIN_MIN_POINTS,
          shortcoming: review?.shortcoming ?? "",
          rootReason: review?.rootReason ?? "",
        };
      });
  },
});

/**
 * Copies last week's tasks into an empty week. Keeps the plan, resets the
 * execution state. Subtasks are carried over as unfinished steps.
 */
export const cloneLastWeek = mutation({
  args: { weekStartDate: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const target = cleanWeekStart(args.weekStartDate);
    const source = addDays(target, -7);
    const targetEnd = addDays(target, 6);
    const sourceEnd = addDays(source, 6);

    const existing = await ctx.db
      .query("tasks")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).gte("date", target).lte("date", targetEnd),
      )
      .first();
    if (existing !== null) {
      throw new Error("This week already has tasks.");
    }

    const sourceTasks = await ctx.db
      .query("tasks")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).gte("date", source).lte("date", sourceEnd),
      )
      .collect();
    if (sourceTasks.length === 0) {
      throw new Error("Last week has no tasks to clone.");
    }

    const touched = new Set<string>();
    for (const task of sourceTasks.sort((a, b) =>
      a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1,
    )) {
      const date = addDays(task.date, 7);
      touched.add(date);
      await ctx.db.insert("tasks", {
        userId,
        date,
        title: task.title,
        pillar: task.pillar,
        points: task.points,
        ...(task.startTime === undefined ? {} : { startTime: task.startTime }),
        ...(task.until === undefined ? {} : { until: task.until }),
        alarmSet: task.alarmSet,
        status: "not_started",
        order: task.order,
        focusSeconds: 0,
        ...(task.subtasks === undefined
          ? {}
          : {
              subtasks: task.subtasks.map((item) => ({
                ...item,
                done: false,
                ...(item.status !== undefined
                  ? { status: "not_started" as const }
                  : {}),
              })),
            }),
      });
    }

    for (const date of touched) {
      await recomputeDayScore(ctx, userId, date);
    }
    return sourceTasks.length;
  },
});

export const saveReview = mutation({
  args: {
    weekStartDate: v.string(),
    shortcoming: v.string(),
    rootReason: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const week = cleanWeekStart(args.weekStartDate);
    const shortcoming = cleanReviewText(args.shortcoming, "Shortcoming");
    const rootReason = cleanReviewText(args.rootReason, "Root reason");
    if (shortcoming.length === 0 && rootReason.length === 0) {
      throw new Error("Write the shortcoming or the root reason first.");
    }

    const existing = await ctx.db
      .query("weekReviews")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", week),
      )
      .first();
    if (existing !== null) {
      await ctx.db.patch(existing._id, { shortcoming, rootReason });
      return existing._id;
    }
    return await ctx.db.insert("weekReviews", {
      userId,
      weekStart: week,
      shortcoming,
      rootReason,
    });
  },
});

export const deleteReview = mutation({
  args: { weekStartDate: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const week = cleanWeekStart(args.weekStartDate);
    const existing = await ctx.db
      .query("weekReviews")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", week),
      )
      .first();
    if (existing !== null) {
      await ctx.db.delete(existing._id);
    }
  },
});
