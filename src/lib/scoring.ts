/**
 * Scoring, time-block and deadline rules. All views import these; nothing
 * else re-implements them.
 */
import {
  POINTS_PER_DAY,
  POINTS_PER_WEEK,
  WIN_MIN_POINTS,
  type Importance,
  type PillarKey,
  type PillarSetting,
  type PriorityLabel,
  type TaskStatus,
} from "./config";
import {
  differenceInDays,
  isSunday,
  parseTimeToMinutes,
  type DateString,
} from "./dates";

export interface ScorableTask {
  date: DateString;
  pillar: PillarKey;
  points: number;
  status: TaskStatus;
}

export interface TimedTask {
  startTime?: string | null;
  until?: string | null;
}

export interface DeadlineLike {
  dueDate: DateString;
  importance: Importance;
  urgency: Importance;
  done: boolean;
}

export interface PillarBreakdownEntry {
  key: PillarKey;
  label: string;
  earned: number;
  target: number;
}

export function scoredDayCount(weekStarts: DateString[]): number {
  return weekStarts.filter((date) => !isSunday(date)).length;
}

/** A done task on a Sunday never earns points. */
export function taskEarnedPoints(task: ScorableTask): number {
  if (task.status !== "done" || isSunday(task.date)) {
    return 0;
  }
  return task.points;
}

/** Raw done points for a day, before the 20-point cap. */
export function donePoints(tasks: readonly ScorableTask[]): number {
  return tasks.reduce((total, task) => total + taskEarnedPoints(task), 0);
}

/** The points that count for a day: the raw total capped at 20. */
export function dayScore(tasks: readonly ScorableTask[]): number {
  return Math.min(POINTS_PER_DAY, donePoints(tasks));
}

/** All planned points, including tasks that are not done. */
export function plannedPoints(tasks: readonly ScorableTask[]): number {
  return tasks.reduce((total, task) => total + task.points, 0);
}

/** True when the plan allocates more than the day can actually award. */
export function isOverPlanned(tasks: readonly ScorableTask[]): boolean {
  return plannedPoints(tasks) > POINTS_PER_DAY;
}

/** Raw done points per pillar, against each pillar's daily target. */
export function pillarBreakdown(
  tasks: readonly ScorableTask[],
  pillars: readonly PillarSetting[],
): PillarBreakdownEntry[] {
  return pillars.map((pillar) => ({
    key: pillar.key,
    label: pillar.label,
    earned: tasks
      .filter((task) => task.pillar === pillar.key)
      .reduce((total, task) => total + taskEarnedPoints(task), 0),
    target: pillar.dailyTarget,
  }));
}

export function weekScore(scores: readonly number[]): number {
  return Math.min(
    POINTS_PER_WEEK,
    scores.reduce((total, score) => total + score, 0),
  );
}

/** 0–100, from the 120-point week. */
export function weekPercentage(score: number): number {
  return Math.round((score / POINTS_PER_WEEK) * 1000) / 10;
}

export function isWin(score: number): boolean {
  return score >= WIN_MIN_POINTS;
}

function validTimeBlock(
  task: TimedTask,
): { start: number; end: number } | null {
  if (!task.startTime || !task.until) {
    return null;
  }
  const start = parseTimeToMinutes(task.startTime);
  const end = parseTimeToMinutes(task.until);
  if (start === null || end === null || end <= start) {
    return null;
  }
  return { start, end };
}

/** A task with both times whose end is not after its start. */
export function isInvalidTimeBlock(task: TimedTask): boolean {
  if (!task.startTime || !task.until) {
    return false;
  }
  const start = parseTimeToMinutes(task.startTime);
  const end = parseTimeToMinutes(task.until);
  return start === null || end === null || end <= start;
}

export function timeBlockedMinutes(tasks: readonly TimedTask[]): number {
  return tasks.reduce((total, task) => {
    const block = validTimeBlock(task);
    return block === null ? total : total + (block.end - block.start);
  }, 0);
}

export function timeBlockedHours(tasks: readonly TimedTask[]): number {
  return timeBlockedMinutes(tasks) / 60;
}

export function unassignedHours(
  freeHours: number,
  tasks: readonly TimedTask[],
): number {
  return Math.max(0, freeHours - timeBlockedHours(tasks));
}

/** Number of overlapping pairs among valid time blocks. */
export function overlappingBlockCount(tasks: readonly TimedTask[]): number {
  const blocks = tasks
    .map(validTimeBlock)
    .filter((block): block is { start: number; end: number } => block !== null)
    .sort((a, b) => a.start - b.start);
  let overlaps = 0;
  for (let index = 1; index < blocks.length; index += 1) {
    const previous = blocks[index - 1];
    const current = blocks[index];
    if (previous !== undefined && current !== undefined) {
      if (current.start < previous.end) {
        overlaps += 1;
      }
    }
  }
  return overlaps;
}

export function hasOverlappingBlocks(tasks: readonly TimedTask[]): boolean {
  return overlappingBlockCount(tasks) > 0;
}

/** Priority is derived, never stored. */
export function derivePriority(
  importance: Importance,
  urgency: Importance,
  done: boolean,
): PriorityLabel {
  if (done) {
    return "Done";
  }
  if (importance === "High" && urgency === "High") {
    return "Critical";
  }
  if (importance === "High" || urgency === "High") {
    return "High";
  }
  return "Medium";
}

export type CountdownTone = "done" | "danger" | "warning" | "neutral";

export interface DeadlineCountdown {
  label: string;
  tone: CountdownTone;
}

export function deadlineCountdown(
  dueDate: DateString,
  today: DateString,
  done: boolean,
): DeadlineCountdown {
  if (done) {
    return { label: "Completed", tone: "done" };
  }
  const days = differenceInDays(today, dueDate);
  if (days < 0) {
    const overdue = Math.abs(days);
    return {
      label: `${overdue} ${overdue === 1 ? "day" : "days"} overdue`,
      tone: "danger",
    };
  }
  if (days === 0) {
    return { label: "Due today", tone: "danger" };
  }
  return {
    label: `${days} ${days === 1 ? "day" : "days"} left`,
    tone: days <= 3 ? "warning" : "neutral",
  };
}

/** Whole minutes of focus, for the Today header. */
export function totalFocusMinutes(
  sessions: readonly { elapsedSeconds?: number | null }[],
): number {
  return Math.floor(
    sessions.reduce(
      (total, session) => total + (session.elapsedSeconds ?? 0),
      0,
    ) / 60,
  );
}
