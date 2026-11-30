import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import {
  createDefaultPillars,
  DEFAULT_MESS_UP_SCRIPT,
  DEFAULT_THEME,
  DEFAULT_WAKE_UP_TIME,
  PILLAR_KEYS,
} from "../src/lib/config";
import { isValidTimeZone } from "../src/lib/dates";
import { pillarValidator, themeValidator } from "./validators";
import type { Doc } from "./_generated/dataModel";

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      return null;
    }
    return await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
  },
});

/**
 * Idempotently creates the built-in settings for a new account. Called once
 * after the first authenticated sync; no sample tasks or goals are created.
 */
export const ensure = mutation({
  args: { timezone: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new Error("Not signed in");
    }
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existing !== null) {
      return existing._id;
    }
    return await ctx.db.insert("settings", {
      userId,
      timezone: isValidTimeZone(args.timezone) ? args.timezone : "UTC",
      wakeUpTime: DEFAULT_WAKE_UP_TIME,
      theme: DEFAULT_THEME,
      pillars: createDefaultPillars(),
      messUpScript: DEFAULT_MESS_UP_SCRIPT,
      onboardingDone: false,
    });
  },
});

export const update = mutation({
  args: {
    timezone: v.optional(v.string()),
    wakeUpTime: v.optional(v.string()),
    theme: v.optional(themeValidator),
    pillars: v.optional(
      v.array(
        v.object({
          key: pillarValidator,
          label: v.string(),
          dailyTarget: v.number(),
        }),
      ),
    ),
    messUpScript: v.optional(v.string()),
    onboardingDone: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new Error("Not signed in");
    }
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existing === null) {
      throw new Error("Settings have not been created yet");
    }

    const patch: Partial<Omit<Doc<"settings">, "_id" | "_creationTime">> = {};
    if (args.timezone !== undefined) {
      if (!isValidTimeZone(args.timezone)) {
        throw new Error("Invalid timezone");
      }
      patch.timezone = args.timezone;
    }
    if (args.wakeUpTime !== undefined) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(args.wakeUpTime)) {
        throw new Error("Wake-up time must be HH:MM");
      }
      patch.wakeUpTime = args.wakeUpTime;
    }
    if (args.theme !== undefined) {
      patch.theme = args.theme;
    }
    if (args.pillars !== undefined) {
      const keys = args.pillars.map((pillar) => pillar.key).sort();
      const expected = [...PILLAR_KEYS].sort();
      if (
        keys.length !== 3 ||
        keys.some((key, index) => key !== expected[index])
      ) {
        throw new Error("Pillars must be career, fitness and intelligence");
      }
      for (const pillar of args.pillars) {
        if (
          !Number.isFinite(pillar.dailyTarget) ||
          pillar.dailyTarget < 0 ||
          pillar.dailyTarget > 20
        ) {
          throw new Error("Pillar targets must be between 0 and 20");
        }
        if (pillar.label.trim().length === 0) {
          throw new Error("Pillar labels cannot be empty");
        }
      }
      patch.pillars = args.pillars.map((pillar) => ({
        key: pillar.key,
        label: pillar.label.trim(),
        dailyTarget: pillar.dailyTarget,
      }));
    }
    if (args.messUpScript !== undefined) {
      patch.messUpScript = args.messUpScript;
    }
    if (args.onboardingDone !== undefined) {
      patch.onboardingDone = args.onboardingDone;
    }

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(existing._id, patch);
    }
    return existing._id;
  },
});
