import { v } from "convex/values";

export const themeValidator = v.union(
  v.literal("light"),
  v.literal("dark"),
  v.literal("system"),
);

export const pillarValidator = v.union(
  v.literal("career"),
  v.literal("fitness"),
  v.literal("intelligence"),
);

export const taskPointsValidator = v.union(
  v.literal(8),
  v.literal(6),
  v.literal(4),
  v.literal(2),
);

export const taskStatusValidator = v.union(
  v.literal("not_started"),
  v.literal("in_progress"),
  v.literal("done"),
);

export const subtaskValidator = v.object({
  id: v.string(),
  text: v.string(),
  done: v.boolean(),
  status: v.optional(taskStatusValidator),
  points: v.optional(v.number()),
});

export const milestoneValidator = v.object({
  id: v.string(),
  text: v.string(),
  done: v.boolean(),
  status: v.optional(taskStatusValidator),
});

export const levelValidator = v.union(
  v.literal("High"),
  v.literal("Medium"),
  v.literal("Low"),
);

export const experimentKindValidator = v.union(
  v.literal("works"),
  v.literal("doesnt"),
);

export const manualSectionValidator = v.union(
  v.literal("rules"),
  v.literal("affirmations"),
  v.literal("inDoubt"),
  v.literal("preventive"),
  v.literal("purpose"),
  v.literal("visualization"),
);

export const problemStatusValidator = v.union(
  v.literal("open"),
  v.literal("testing_fix"),
  v.literal("resolved"),
);

export const problemSourceValidator = v.union(
  v.literal("manual"),
  v.literal("drop"),
  v.literal("messup"),
);

export const focusSessionStatusValidator = v.union(
  v.literal("running"),
  v.literal("paused"),
  v.literal("completed"),
  v.literal("cancelled"),
);
