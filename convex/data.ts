import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireUserId } from "./lib/auth";
import { recomputeDayScore } from "./lib/scores";
import { addDays, isDateString, weekStart } from "../src/lib/dates";
import {
  createDefaultPillars,
  DEFAULT_MESS_UP_SCRIPT,
  DEFAULT_THEME,
  DEFAULT_WAKE_UP_TIME,
} from "../src/lib/config";

const USER_TABLES = [
  "tasks",
  "dayScores",
  "dayPlans",
  "tomorrowLocks",
  "weeklyPriorities",
  "errands",
  "primaryGoal",
  "deadlines",
  "experiments",
  "manualItems",
  "dataDrops",
  "problems",
  "weekReviews",
  "focusSessions",
] as const;

async function clearTemplateRows(ctx: MutationCtx, userId: Id<"users">) {
  const affectedDates = new Set<string>();
  for (const table of USER_TABLES) {
    const rows = await ctx.db
      .query(table)
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();
    for (const row of rows) {
      if (row.isTemplate) {
        if (table === "tasks" && "date" in row && typeof row.date === "string") {
          affectedDates.add(row.date);
        }
        await ctx.db.delete(row._id);
      }
    }
  }
  for (const date of affectedDates) {
    await recomputeDayScore(ctx, userId, date);
  }
}

async function clearAllUserRows(ctx: MutationCtx, userId: Id<"users">) {
  for (const table of USER_TABLES) {
    const rows = await ctx.db
      .query(table)
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();
    for (const row of rows) {
      await ctx.db.delete(row._id);
    }
  }
}

export const loadTemplate = mutation({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.today)) {
      throw new Error("Invalid date.");
    }
    const today = args.today;
    const week = weekStart(today);

    await clearTemplateRows(ctx, userId);

    const starterTasks = [
      {
        title: "Deep work block",
        pillar: "career" as const,
        points: 8 as const,
        startTime: "07:00",
        until: "09:30",
      },
      {
        title: "Focused sprint",
        pillar: "career" as const,
        points: 4 as const,
        startTime: "11:00",
        until: "12:30",
      },
      {
        title: "Strength workout",
        pillar: "fitness" as const,
        points: 4 as const,
        startTime: "17:30",
        until: "18:30",
      },
      {
        title: "Reading block",
        pillar: "intelligence" as const,
        points: 4 as const,
        startTime: "21:00",
        until: "22:00",
      },
    ];
    for (const [index, task] of starterTasks.entries()) {
      await ctx.db.insert("tasks", {
        userId,
        date: today,
        title: task.title,
        pillar: task.pillar,
        points: task.points,
        startTime: task.startTime,
        until: task.until,
        alarmSet: false,
        status: "not_started",
        order: index,
        focusSeconds: 0,
        isTemplate: true,
      });
    }
    await recomputeDayScore(ctx, userId, today);

    for (const [index, text] of [
      "Ship the main weekly deliverable before Friday",
      "Hit 4 strength sessions this week",
    ].entries()) {
      await ctx.db.insert("weeklyPriorities", {
        userId,
        weekStart: week,
        text,
        done: false,
        order: index,
        isTemplate: true,
      });
    }

    const now = Date.now();
    for (const text of ["Pick up groceries", "Reply to pending messages"]) {
      await ctx.db.insert("errands", {
        userId,
        text,
        done: false,
        createdAt: now,
        isTemplate: true,
      });
    }

    const existingGoal = await ctx.db
      .query("primaryGoal")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existingGoal === null) {
      await ctx.db.insert("primaryGoal", {
        userId,
        title: "Complete 90-day flagship project",
        deadline: addDays(today, 90),
        objective: "Deliver a measurable milestone with consistent daily blocks.",
        mustDo: "Protect the morning deep-work block before checking messages.",
        isTemplate: true,
      });
    }

    const starterDeadlines = [
      {
        title: "Finish first milestone draft",
        pillar: "career" as const,
        dueDate: addDays(today, 4),
        importance: "High" as const,
        urgency: "High" as const,
      },
      {
        title: "Complete mid-cycle fitness check-in",
        pillar: "fitness" as const,
        dueDate: addDays(today, 12),
        importance: "High" as const,
        urgency: "Medium" as const,
      },
      {
        title: "Synthesize reading notes",
        pillar: "intelligence" as const,
        dueDate: addDays(today, 18),
        importance: "Medium" as const,
        urgency: "Medium" as const,
      },
    ];
    for (const item of starterDeadlines) {
      await ctx.db.insert("deadlines", {
        userId,
        ...item,
        done: false,
        isTemplate: true,
      });
    }

    for (const text of [
      "Phone stays outside the workspace during morning deep work",
      "Lock tomorrow's #1 task before 9 PM",
    ]) {
      await ctx.db.insert("experiments", {
        userId,
        kind: "works",
        text,
        isTemplate: true,
      });
    }
    for (const text of [
      "Checking email before starting the first block",
      "Scheduling back-to-back tasks with zero buffer",
    ]) {
      await ctx.db.insert("experiments", {
        userId,
        kind: "doesnt",
        text,
        isTemplate: true,
      });
    }

    const manualSeeds: {
      section:
        | "rules"
        | "affirmations"
        | "inDoubt"
        | "preventive"
        | "purpose"
        | "visualization";
      items: { text: string; url?: string }[];
    }[] = [
      {
        section: "rules",
        items: [
          { text: "Start the hardest block before noon." },
          { text: "Zero-point errands never replace 8-point work." },
        ],
      },
      {
        section: "affirmations",
        items: [
          { text: "I execute my plan calmly regardless of how I feel in the moment." },
          { text: "I finish what I start and honor every block on my calendar." },
        ],
      },
      {
        section: "inDoubt",
        items: [
          { text: "Shrink the next step to 15 minutes and begin." },
          { text: "Action cures anxiety faster than planning." },
        ],
      },
      {
        section: "preventive",
        items: [
          { text: "Keep phone on silent across the room during focus blocks." },
          { text: "Set tomorrow's alarm before closing the laptop." },
        ],
      },
      {
        section: "purpose",
        items: [
          { text: "Build craft that compounds over years." },
          { text: "Stay physically strong and mentally clear." },
          { text: "Keep promises made to myself." },
        ],
      },
      {
        section: "visualization",
        items: [
          { text: "Calm, focused morning execution" },
          { text: "Consistent 61+ point weeks" },
        ],
      },
    ];
    for (const group of manualSeeds) {
      for (const [index, item] of group.items.entries()) {
        await ctx.db.insert("manualItems", {
          userId,
          section: group.section,
          text: item.text,
          ...(group.section === "purpose" ? { done: false } : {}),
          ...(item.url ? { url: item.url } : {}),
          order: index,
          isTemplate: true,
        });
      }
    }

    await ctx.db.insert("dataDrops", {
      userId,
      date: today,
      text: "Delayed starting the afternoon block after opening a news tab.",
      isTemplate: true,
    });

    await ctx.db.insert("problems", {
      userId,
      issue: "Drifting into low-value browsing between blocks",
      trigger: "Leaving browser tabs open after finishing a task",
      underlyingNeed: "Mental rest without structure",
      dailyPattern: true,
      emotionalImpact: 45,
      longTermHarm: "Erodes 30–45 minutes of daily focus time",
      solution: "Close all tabs at block end and take a 5-minute walk.",
      practical: true,
      appliesLongTerm: true,
      longTermSatisfaction: true,
      status: "testing_fix",
      source: "manual",
      isTemplate: true,
    });

    const settings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (settings !== null && !settings.onboardingDone) {
      await ctx.db.patch(settings._id, { onboardingDone: true });
    }
  },
});

export const removeTemplate = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    await clearTemplateRows(ctx, userId);
  },
});

export const exportAll = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const settings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    const byUser = async <T extends (typeof USER_TABLES)[number]>(table: T) =>
      await ctx.db
        .query(table)
        .filter((q) => q.eq(q.field("userId" as never), userId as never))
        .collect();

    return {
      version: 1,
      exportedAt: Date.now(),
      settings,
      tasks: await byUser("tasks"),
      dayPlans: await byUser("dayPlans"),
      tomorrowLocks: await byUser("tomorrowLocks"),
      weeklyPriorities: await byUser("weeklyPriorities"),
      errands: await byUser("errands"),
      primaryGoal: await byUser("primaryGoal"),
      deadlines: await byUser("deadlines"),
      experiments: await byUser("experiments"),
      manualItems: await byUser("manualItems"),
      dataDrops: await byUser("dataDrops"),
      problems: await byUser("problems"),
      weekReviews: await byUser("weekReviews"),
      focusSessions: await byUser("focusSessions"),
    };
  },
});

export const importAll = mutation({
  args: { payload: v.any() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const data = args.payload;
    if (typeof data !== "object" || data === null || data.version !== 1) {
      throw new Error("Invalid BRAIN export file (expected version 1).");
    }

    await clearAllUserRows(ctx, userId);

    const existingSettings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existingSettings !== null && data.settings && typeof data.settings === "object") {
      await ctx.db.patch(existingSettings._id, {
        timezone: data.settings.timezone ?? existingSettings.timezone,
        wakeUpTime: data.settings.wakeUpTime ?? existingSettings.wakeUpTime,
        theme: data.settings.theme ?? existingSettings.theme,
        pillars: data.settings.pillars ?? existingSettings.pillars,
        messUpScript: data.settings.messUpScript ?? existingSettings.messUpScript,
        onboardingDone: Boolean(data.settings.onboardingDone),
      });
    }

    const idMap = new Map<string, string>();
    const mapId = <T extends string>(oldId: string | undefined): T | undefined => {
      if (!oldId) return undefined;
      return idMap.get(oldId) as T | undefined;
    };

    const arr = (key: string): Record<string, unknown>[] =>
      Array.isArray(data[key]) ? data[key] : [];

    // Pass 1: Insert all records and record oldId -> newId.
    const withUser = (rest: Record<string, unknown>) =>
      ({ ...rest, userId }) as never;
    const taskDates = new Set<string>();
    for (const row of arr("tasks")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      const newId = await ctx.db.insert("tasks", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
      if (typeof rest.date === "string") taskDates.add(rest.date);
    }

    for (const row of arr("dayPlans")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      const newId = await ctx.db.insert("dayPlans", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
    }

    const lockRefs: { newId: Id<"tomorrowLocks">; oldTaskId?: string }[] = [];
    for (const row of arr("tomorrowLocks")) {
      const { _id, _creationTime, userId: _u, scheduledTaskId, ...rest } = row;
      const newId = await ctx.db.insert("tomorrowLocks", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
      if (typeof scheduledTaskId === "string") {
        lockRefs.push({ newId, oldTaskId: scheduledTaskId });
      }
    }

    for (const row of arr("weeklyPriorities")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      await ctx.db.insert("weeklyPriorities", withUser(rest));
    }

    for (const row of arr("errands")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      await ctx.db.insert("errands", withUser(rest));
    }

    for (const row of arr("primaryGoal")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      await ctx.db.insert("primaryGoal", withUser(rest));
    }

    for (const row of arr("deadlines")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      await ctx.db.insert("deadlines", withUser(rest));
    }

    for (const row of arr("experiments")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      await ctx.db.insert("experiments", withUser(rest));
    }

    const manualRefs: { newId: Id<"manualItems">; oldProblemId?: string }[] = [];
    for (const row of arr("manualItems")) {
      const { _id, _creationTime, userId: _u, sourceProblemId, ...rest } = row;
      const newId = await ctx.db.insert("manualItems", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
      if (typeof sourceProblemId === "string") {
        manualRefs.push({ newId, oldProblemId: sourceProblemId });
      }
    }

    const dropRefs: { newId: Id<"dataDrops">; oldProblemId?: string }[] = [];
    for (const row of arr("dataDrops")) {
      const { _id, _creationTime, userId: _u, problemId, ...rest } = row;
      const newId = await ctx.db.insert("dataDrops", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
      if (typeof problemId === "string") {
        dropRefs.push({ newId, oldProblemId: problemId });
      }
    }

    const problemRefs: {
      newId: Id<"problems">;
      oldDropId?: string;
      oldRuleId?: string;
    }[] = [];
    for (const row of arr("problems")) {
      const {
        _id,
        _creationTime,
        userId: _u,
        sourceDropId,
        promotedRuleId,
        ...rest
      } = row;
      const newId = await ctx.db.insert("problems", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
      if (typeof sourceDropId === "string" || typeof promotedRuleId === "string") {
        problemRefs.push({
          newId,
          oldDropId: typeof sourceDropId === "string" ? sourceDropId : undefined,
          oldRuleId:
            typeof promotedRuleId === "string" ? promotedRuleId : undefined,
        });
      }
    }

    for (const row of arr("weekReviews")) {
      const { _id, _creationTime, userId: _u, ...rest } = row;
      await ctx.db.insert("weekReviews", withUser(rest));
    }

    const focusRefs: { newId: Id<"focusSessions">; oldTaskId?: string }[] = [];
    for (const row of arr("focusSessions")) {
      const {
        _id,
        _creationTime,
        userId: _u,
        taskId,
        scheduledJobId: _j,
        ...rest
      } = row;
      const newId = await ctx.db.insert("focusSessions", withUser(rest));
      if (typeof _id === "string") idMap.set(_id, newId);
      if (typeof taskId === "string") {
        focusRefs.push({ newId, oldTaskId: taskId });
      }
    }

    // Pass 2: Patch all cross-references and rebuild dayScores.
    for (const ref of lockRefs) {
      const scheduledTaskId = mapId<Id<"tasks">>(ref.oldTaskId);
      if (scheduledTaskId) {
        await ctx.db.patch(ref.newId, { scheduledTaskId });
      }
    }
    for (const ref of manualRefs) {
      const sourceProblemId = mapId<Id<"problems">>(ref.oldProblemId);
      if (sourceProblemId) {
        await ctx.db.patch(ref.newId, { sourceProblemId });
      }
    }
    for (const ref of dropRefs) {
      const problemId = mapId<Id<"problems">>(ref.oldProblemId);
      if (problemId) {
        await ctx.db.patch(ref.newId, { problemId });
      }
    }
    for (const ref of problemRefs) {
      const sourceDropId = mapId<Id<"dataDrops">>(ref.oldDropId);
      const promotedRuleId = mapId<Id<"manualItems">>(ref.oldRuleId);
      if (sourceDropId || promotedRuleId) {
        await ctx.db.patch(ref.newId, {
          ...(sourceDropId ? { sourceDropId } : {}),
          ...(promotedRuleId ? { promotedRuleId } : {}),
        });
      }
    }
    for (const ref of focusRefs) {
      const taskId = mapId<Id<"tasks">>(ref.oldTaskId);
      if (taskId) {
        await ctx.db.patch(ref.newId, { taskId });
      }
    }

    for (const date of taskDates) {
      await recomputeDayScore(ctx, userId, date);
    }
  },
});

export const deleteAllData = mutation({
  args: { confirmation: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (args.confirmation.trim() !== "DELETE") {
      throw new Error('Type "DELETE" to confirm.');
    }
    await clearAllUserRows(ctx, userId);
    const settings = await ctx.db
      .query("settings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (settings !== null) {
      await ctx.db.patch(settings._id, {
        wakeUpTime: DEFAULT_WAKE_UP_TIME,
        theme: DEFAULT_THEME,
        pillars: createDefaultPillars(),
        messUpScript: DEFAULT_MESS_UP_SCRIPT,
        onboardingDone: false,
      });
    }
  },
});
