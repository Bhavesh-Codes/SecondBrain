import type { FunctionReturnType } from "convex/server";
import type { Id } from "../../convex/_generated/dataModel";
import type { api } from "../../convex/_generated/api";
import type { TaskStatus } from "./config";

export type TodayBundle = FunctionReturnType<typeof api.today.todayBundle>;
export type TodayTask = TodayBundle["tasks"][number];
export type SubtaskItem = NonNullable<TodayTask["subtasks"]>[number];
export type TodayGoal = TodayBundle["primaryGoal"];
export type TodayLock = TodayBundle["tomorrowLock"];
export type WeeklyPriority = TodayBundle["weeklyPriorities"][number];
export type Errand = TodayBundle["errands"][number];
export type ActiveFocusSession = TodayBundle["activeFocus"];

export type WeeklyBundle = FunctionReturnType<typeof api.weekly.weekBundle>;
export type WeekReview = WeeklyBundle["review"];
export type ReviewLogEntry = FunctionReturnType<
  typeof api.weekly.reviewLog
>[number];

export type GoalsBundle = FunctionReturnType<typeof api.goals.goalsBundle>;
export type DeadlineItem = GoalsBundle["deadlines"][number];
export type ExperimentItem = GoalsBundle["experiments"][number];

export type MindBundle = FunctionReturnType<typeof api.mind.mindBundle>;
export type ManualItem = MindBundle["manualItems"][number];
export type DataDropItem = MindBundle["dataDrops"][number];
export type ProblemItem = MindBundle["problems"][number];

export interface CreateTaskInput {
  title: string;
  pillar: TodayTask["pillar"];
  points: TodayTask["points"];
  startTime?: string | null;
  until?: string | null;
  alarmSet: boolean;
  subtasks?: SubtaskItem[];
}

export interface UpdateTaskInput {
  id: Id<"tasks">;
  title?: string;
  pillar?: TodayTask["pillar"];
  points?: TodayTask["points"];
  startTime?: string | null;
  until?: string | null;
  alarmSet?: boolean;
  subtasks?: SubtaskItem[];
}

export interface TaskActions {
  create: (input: CreateTaskInput) => Promise<unknown>;
  update: (input: UpdateTaskInput) => Promise<unknown>;
  remove: (id: Id<"tasks">) => Promise<unknown>;
  toggleDone: (id: Id<"tasks">) => Promise<unknown>;
  setStatus: (id: Id<"tasks">, status: TaskStatus) => Promise<unknown>;
  toggleAlarm: (id: Id<"tasks">) => Promise<unknown>;
  reorder: (orderedIds: Id<"tasks">[]) => Promise<unknown>;
  addSubtask: (
    id: Id<"tasks">,
    text: string,
    points?: number,
  ) => Promise<unknown>;
  toggleSubtask: (id: Id<"tasks">, subtaskId: string) => Promise<unknown>;
  setSubtaskStatus: (
    id: Id<"tasks">,
    subtaskId: string,
    status: TaskStatus,
  ) => Promise<unknown>;
  removeSubtask: (id: Id<"tasks">, subtaskId: string) => Promise<unknown>;
}
