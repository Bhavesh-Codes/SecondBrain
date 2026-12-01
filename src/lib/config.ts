/**
 * Game rules and shared constants. Everything that depends on the scoring
 * system imports from here. Keep this file free of DOM APIs so the Convex
 * backend can use it too.
 */

/** Maximum points for one scoring day. */
export const POINTS_PER_DAY = 20;

/** Monday through Saturday score; Sunday is a review day. */
export const SCORING_DAYS_PER_WEEK = 6;

/** Maximum points for one week. */
export const POINTS_PER_WEEK = POINTS_PER_DAY * SCORING_DAYS_PER_WEEK;

/** A week is won by finishing strictly above this percentage. */
export const WIN_PERCENTAGE_THRESHOLD = 50;

/** Points needed to win: 61 of 120. */
export const WIN_MIN_POINTS = Math.floor(
  (POINTS_PER_WEEK * WIN_PERCENTAGE_THRESHOLD) / 100,
) + 1;

export const TASK_POINTS = [8, 6, 4, 2] as const;
export type TaskPoints = (typeof TASK_POINTS)[number];

export const POINT_WEIGHTS = [
  { points: 8, label: "Hardest", timeHint: "2–4h" },
  { points: 6, label: "Hard", timeHint: "" },
  { points: 4, label: "Medium", timeHint: "1–2h" },
  { points: 2, label: "Light", timeHint: "30m" },
] as const satisfies readonly {
  points: TaskPoints;
  label: string;
  timeHint: string;
}[];

export const PILLAR_KEYS = ["career", "fitness", "intelligence"] as const;
export type PillarKey = (typeof PILLAR_KEYS)[number];

export const PILLAR_COLORS: Record<PillarKey, string> = {
  career: "#8b5cf6",
  fitness: "#ec4899",
  intelligence: "#3b82f6",
};

export const PILLAR_BG_CLASSES: Record<PillarKey, string> = {
  career: "bg-pillar-career",
  fitness: "bg-pillar-fitness",
  intelligence: "bg-pillar-intelligence",
};

export const PILLAR_TEXT_CLASSES: Record<PillarKey, string> = {
  career: "text-pillar-career",
  fitness: "text-pillar-fitness",
  intelligence: "text-pillar-intelligence",
};

export const PILLAR_BADGE_CLASSES: Record<PillarKey, string> = {
  career:
    "border-violet-500/30 bg-violet-500/12 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  fitness:
    "border-pink-500/30 bg-pink-500/12 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300",
  intelligence:
    "border-blue-500/30 bg-blue-500/12 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
};

export interface PillarSetting {
  key: PillarKey;
  label: string;
  dailyTarget: number;
}

/** Fixed pillar identity and colors; labels and targets are editable. */
export const DEFAULT_PILLAR_SETTINGS: readonly PillarSetting[] = [
  { key: "career", label: "Career", dailyTarget: 12 },
  { key: "fitness", label: "Fitness", dailyTarget: 4 },
  { key: "intelligence", label: "Intelligence", dailyTarget: 4 },
];

/** A fresh copy, safe for the backend to store or the UI to edit. */
export function createDefaultPillars(): PillarSetting[] {
  return DEFAULT_PILLAR_SETTINGS.map((pillar) => ({ ...pillar }));
}

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "light";

export const DEFAULT_WAKE_UP_TIME = "06:00";

export const TASK_STATUSES = ["not_started", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
};

export const IMPORTANCE_LEVELS = ["High", "Medium", "Low"] as const;
export type Importance = (typeof IMPORTANCE_LEVELS)[number];

export type Priority = "Critical" | "High" | "Medium";
export type PriorityLabel = Priority | "Done";

export const EXPERIMENT_KINDS = ["works", "doesnt"] as const;
export type ExperimentKind = (typeof EXPERIMENT_KINDS)[number];

export const MANUAL_SECTIONS = [
  "rules",
  "affirmations",
  "inDoubt",
  "preventive",
  "purpose",
  "visualization",
] as const;
export type ManualSection = (typeof MANUAL_SECTIONS)[number];

export const PROBLEM_STATUSES = ["open", "testing_fix", "resolved"] as const;
export type ProblemStatus = (typeof PROBLEM_STATUSES)[number];

export const PROBLEM_SOURCES = ["manual", "drop", "messup"] as const;
export type ProblemSource = (typeof PROBLEM_SOURCES)[number];

export const FOCUS_SESSION_STATUSES = [
  "running",
  "paused",
  "completed",
  "cancelled",
] as const;
export type FocusSessionStatus = (typeof FOCUS_SESSION_STATUSES)[number];

/** The three recovery rules shown by the When You Mess Up flow. */
export const MESS_UP_RULES = [
  "Repair, don’t blame.",
  "It is okay.",
  "Fix, don’t fixate.",
] as const;

/** Built-in reset script; editable by the user. */
export const DEFAULT_MESS_UP_SCRIPT =
  "I messed up. I will repair what I can, accept that it happened without blaming myself, and fix the cause instead of fixating on the mistake.";

export const DEFAULT_WEEKLY_PRIORITY_LIMIT = 4;

export const WEEKDAY_LABELS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const DAY_MS = 24 * 60 * 60 * 1000;
