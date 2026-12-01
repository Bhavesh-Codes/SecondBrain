import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import {
  isDateString,
  nextScoringDay,
  weekStart,
  zonedTimeToInstant,
} from "../src/lib/dates";

/**
 * One subscription for the whole Today screen.
 */
export const todayBundle = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.date)) {
      throw new Error("Invalid date.");
    }
    const date = args.date;
    const start = weekStart(date);

    const settings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const primaryGoal = await ctx.db
      .query("primaryGoal")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .collect();
    const dayPlan = await ctx.db
      .query("dayPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .first();
    const todayLock = await ctx.db
      .query("tomorrowLocks")
      .withIndex("by_user_target", (q) =>
        q.eq("userId", userId).eq("targetDate", date),
      )
      .first();
    const tomorrowLock = await ctx.db
      .query("tomorrowLocks")
      .withIndex("by_user_target", (q) =>
        q.eq("userId", userId).eq("targetDate", nextScoringDay(date)),
      )
      .first();
    const weeklyPriorities = await ctx.db
      .query("weeklyPriorities")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", userId).eq("weekStart", start),
      )
      .collect();
    const errands = await ctx.db
      .query("errands")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const runningFocus = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_status", (q) =>
        q.eq("userId", userId).eq("status", "running"),
      )
      .first();
    const pausedFocus =
      runningFocus !== null
        ? null
        : await ctx.db
            .query("focusSessions")
            .withIndex("by_user_status", (q) =>
              q.eq("userId", userId).eq("status", "paused"),
            )
            .first();
    const completedFocus = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_status", (q) =>
        q.eq("userId", userId).eq("status", "completed"),
      )
      .order("desc")
      .take(50);

    const tz = settings?.timezone ?? "UTC";
    const dayStartMs = zonedTimeToInstant(date, 0, 0, 0, tz).getTime();
    const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;
    const todayFocusSeconds = completedFocus.reduce((sum, session) => {
      if (session.startedAt >= dayStartMs && session.startedAt < dayEndMs) {
        return sum + session.elapsedSeconds;
      }
      return sum;
    }, 0);

    return {
      userId,
      settings,
      primaryGoal,
      tasks: tasks.sort((a, b) => a.order - b.order),
      dayPlan,
      todayLock:
        todayLock !== null && todayLock.scheduledTaskId === undefined
          ? todayLock
          : null,
      tomorrowLock:
        tomorrowLock !== null && tomorrowLock.scheduledTaskId === undefined
          ? tomorrowLock
          : null,
      weeklyPriorities: weeklyPriorities.sort((a, b) => a.order - b.order),
      errands: errands.sort((a, b) => b.createdAt - a.createdAt),
      activeFocus: runningFocus ?? pausedFocus,
      latestCompletedFocus: completedFocus[0] ?? null,
      todayFocusSeconds,
    };
  },
});
