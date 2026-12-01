import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";
import {
  experimentKindValidator,
  focusSessionStatusValidator,
  levelValidator,
  manualSectionValidator,
  milestoneValidator,
  pillarValidator,
  problemSourceValidator,
  problemStatusValidator,
  subtaskValidator,
  taskPointsValidator,
  taskStatusValidator,
  themeValidator,
} from "./validators";

/**
 * Every table carries `userId`; queries and mutations always filter by the
 * authenticated user. `isTemplate` marks starter content that can be removed
 * in one action.
 */
export default defineSchema({
  ...authTables,

  settings: defineTable({
    userId: v.id("users"),
    timezone: v.string(),
    wakeUpTime: v.string(),
    theme: themeValidator,
    pillars: v.array(
      v.object({
        key: pillarValidator,
        label: v.string(),
        dailyTarget: v.number(),
      }),
    ),
    messUpScript: v.string(),
    onboardingDone: v.boolean(),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user", ["userId"]),

  tasks: defineTable({
    userId: v.id("users"),
    date: v.string(),
    title: v.string(),
    pillar: pillarValidator,
    points: taskPointsValidator,
    startTime: v.optional(v.string()),
    until: v.optional(v.string()),
    alarmSet: v.boolean(),
    status: taskStatusValidator,
    completedAt: v.optional(v.number()),
    order: v.number(),
    focusSeconds: v.number(),
    subtasks: v.optional(v.array(subtaskValidator)),
    isTemplate: v.optional(v.boolean()),
  })
    .index("by_user_date", ["userId", "date"])
    .index("by_user", ["userId"]),

  dayScores: defineTable({
    userId: v.id("users"),
    date: v.string(),
    weekStart: v.string(),
    score: v.number(),
    hasTasks: v.boolean(),
    isTemplate: v.optional(v.boolean()),
  })
    .index("by_user_week", ["userId", "weekStart"])
    .index("by_user_date", ["userId", "date"]),

  dayPlans: defineTable({
    userId: v.id("users"),
    date: v.string(),
    freeHours: v.number(),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_date", ["userId", "date"]),

  tomorrowLocks: defineTable({
    userId: v.id("users"),
    targetDate: v.string(),
    title: v.string(),
    startTime: v.optional(v.string()),
    alarmSet: v.boolean(),
    pillar: pillarValidator,
    points: taskPointsValidator,
    scheduledTaskId: v.optional(v.id("tasks")),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_target", ["userId", "targetDate"]),

  weeklyPriorities: defineTable({
    userId: v.id("users"),
    weekStart: v.string(),
    text: v.string(),
    done: v.boolean(),
    order: v.number(),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_week", ["userId", "weekStart"]),

  errands: defineTable({
    userId: v.id("users"),
    text: v.string(),
    done: v.boolean(),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user", ["userId"]),

  primaryGoal: defineTable({
    userId: v.id("users"),
    title: v.string(),
    deadline: v.string(),
    objective: v.string(),
    mustDo: v.string(),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user", ["userId"]),

  deadlines: defineTable({
    userId: v.id("users"),
    title: v.string(),
    pillar: pillarValidator,
    dueDate: v.string(),
    importance: levelValidator,
    urgency: levelValidator,
    done: v.boolean(),
    milestones: v.optional(v.array(milestoneValidator)),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_due", ["userId", "dueDate"]),

  experiments: defineTable({
    userId: v.id("users"),
    kind: experimentKindValidator,
    text: v.string(),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_kind", ["userId", "kind"]),

  manualItems: defineTable({
    userId: v.id("users"),
    section: manualSectionValidator,
    text: v.string(),
    done: v.optional(v.boolean()),
    url: v.optional(v.string()),
    category: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    order: v.number(),
    sourceProblemId: v.optional(v.id("problems")),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_section", ["userId", "section"]),

  dataDrops: defineTable({
    userId: v.id("users"),
    date: v.string(),
    text: v.string(),
    problemId: v.optional(v.id("problems")),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_date", ["userId", "date"]),

  problems: defineTable({
    userId: v.id("users"),
    issue: v.string(),
    trigger: v.string(),
    underlyingNeed: v.string(),
    dailyPattern: v.boolean(),
    emotionalImpact: v.number(),
    longTermHarm: v.string(),
    solution: v.string(),
    practical: v.boolean(),
    appliesLongTerm: v.boolean(),
    longTermSatisfaction: v.boolean(),
    status: problemStatusValidator,
    source: problemSourceValidator,
    sourceDropId: v.optional(v.id("dataDrops")),
    promotedRuleId: v.optional(v.id("manualItems")),
    isTemplate: v.optional(v.boolean()),
  })
    .index("by_user_status", ["userId", "status"])
    .index("by_user", ["userId"]),

  weekReviews: defineTable({
    userId: v.id("users"),
    weekStart: v.string(),
    shortcoming: v.string(),
    rootReason: v.string(),
    isTemplate: v.optional(v.boolean()),
  }).index("by_user_week", ["userId", "weekStart"]),

  focusSessions: defineTable({
    userId: v.id("users"),
    taskId: v.optional(v.id("tasks")),
    plannedSeconds: v.number(),
    startedAt: v.number(),
    status: focusSessionStatusValidator,
    pausedAt: v.optional(v.number()),
    accumulatedPausedMs: v.number(),
    endedAt: v.optional(v.number()),
    elapsedSeconds: v.number(),
    scheduledJobId: v.optional(v.string()),
    isTemplate: v.optional(v.boolean()),
  })
    .index("by_user_status", ["userId", "status"])
    .index("by_user", ["userId"]),
});
