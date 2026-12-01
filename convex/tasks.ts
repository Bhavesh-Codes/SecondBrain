import { v } from "convex/values";
import { mutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireUserId } from "./lib/auth";
import { recomputeDayScore } from "./lib/scores";
import { isDateString, parseTimeToMinutes } from "../src/lib/dates";
import {
  pillarValidator,
  subtaskValidator,
  taskPointsValidator,
  taskStatusValidator,
} from "./validators";

function cleanTitle(value: string): string {
  const title = value.trim();
  if (title.length === 0) {
    throw new Error("Give the task a title.");
  }
  if (title.length > 200) {
    throw new Error("Task titles are limited to 200 characters.");
  }
  return title;
}

function cleanDate(value: string): string {
  if (!isDateString(value)) {
    throw new Error("Invalid date.");
  }
  return value;
}

function cleanTime(
  value: string | null | undefined,
  label: string,
): string | undefined {
  if (value === null || value === undefined || value === "") {
    return undefined;
  }
  if (parseTimeToMinutes(value) === null) {
    throw new Error(`${label} must be a valid HH:MM time.`);
  }
  return value;
}

function cleanSubtaskText(value: string): string {
  const text = value.trim();
  if (text.length === 0) {
    throw new Error("Give the subtask a title.");
  }
  if (text.length > 200) {
    throw new Error("Subtasks are limited to 200 characters.");
  }
  return text;
}

function cleanSubtaskPoints(value: number | undefined): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Number.isFinite(value) || value <= 0 || value > 100) {
    throw new Error("Subtask points must be between 1 and 100.");
  }
  return Math.round(value * 10) / 10;
}

function cleanSubtasks(
  subtasks:
    | readonly {
        id: string;
        text: string;
        done: boolean;
        status?: "not_started" | "in_progress" | "done";
        points?: number;
      }[]
    | undefined,
) {
  if (subtasks === undefined) {
    return undefined;
  }
  return subtasks.map((item) => {
    const id = item.id.trim();
    if (id.length === 0) {
      throw new Error("Invalid subtask id.");
    }
    const points = cleanSubtaskPoints(item.points);
    return {
      id,
      text: cleanSubtaskText(item.text),
      done: item.done,
      ...(item.status === undefined ? {} : { status: item.status }),
      ...(points === undefined ? {} : { points }),
    };
  });
}

async function ownTask(
  ctx: Parameters<typeof recomputeDayScore>[0],
  id: Id<"tasks">,
) {
  const userId = await requireUserId(ctx);
  const task = await ctx.db.get(id);
  if (task === null || task.userId !== userId) {
    throw new Error("Task not found.");
  }
  return { userId, task };
}

async function nextOrder(
  ctx: Parameters<typeof recomputeDayScore>[0],
  userId: Id<"users">,
  date: string,
): Promise<number> {
  const tasks = await ctx.db
    .query("tasks")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .collect();
  return tasks.reduce((max, task) => Math.max(max, task.order + 1), 0);
}

export const create = mutation({
  args: {
    date: v.string(),
    title: v.string(),
    pillar: pillarValidator,
    points: taskPointsValidator,
    startTime: v.optional(v.union(v.string(), v.null())),
    until: v.optional(v.union(v.string(), v.null())),
    alarmSet: v.boolean(),
    subtasks: v.optional(v.array(subtaskValidator)),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const date = cleanDate(args.date);
    const startTime = cleanTime(args.startTime, "Start time");
    const until = cleanTime(args.until, "End time");
    const subtasks = cleanSubtasks(args.subtasks);
    const id = await ctx.db.insert("tasks", {
      userId,
      date,
      title: cleanTitle(args.title),
      pillar: args.pillar,
      points: args.points,
      ...(startTime === undefined ? {} : { startTime }),
      ...(until === undefined ? {} : { until }),
      alarmSet: args.alarmSet,
      status: "not_started",
      order: await nextOrder(ctx, userId, date),
      focusSeconds: 0,
      ...(subtasks === undefined ? {} : { subtasks }),
    });
    await recomputeDayScore(ctx, userId, date);
    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("tasks"),
    title: v.optional(v.string()),
    pillar: v.optional(pillarValidator),
    points: v.optional(taskPointsValidator),
    startTime: v.optional(v.union(v.string(), v.null())),
    until: v.optional(v.union(v.string(), v.null())),
    alarmSet: v.optional(v.boolean()),
    subtasks: v.optional(v.array(subtaskValidator)),
  },
  handler: async (ctx, args) => {
    const { userId, task } = await ownTask(ctx, args.id);
    const patch: Record<string, unknown> = {};
    if (args.title !== undefined) {
      patch.title = cleanTitle(args.title);
    }
    if (args.pillar !== undefined) {
      patch.pillar = args.pillar;
    }
    if (args.points !== undefined) {
      patch.points = args.points;
    }
    if (args.startTime !== undefined) {
      patch.startTime = cleanTime(args.startTime, "Start time");
    }
    if (args.until !== undefined) {
      patch.until = cleanTime(args.until, "End time");
    }
    if (args.alarmSet !== undefined) {
      patch.alarmSet = args.alarmSet;
    }
    if (args.subtasks !== undefined) {
      patch.subtasks = cleanSubtasks(args.subtasks);
    }
    await ctx.db.patch(task._id, patch);
    await recomputeDayScore(ctx, userId, task.date);
  },
});

export const remove = mutation({
  args: { id: v.id("tasks"), date: v.string() },
  handler: async (ctx, args) => {
    const { userId, task } = await ownTask(ctx, args.id);
    await ctx.db.delete(task._id);
    await recomputeDayScore(ctx, userId, task.date);
  },
});

export const toggleDone = mutation({
  args: { id: v.id("tasks"), date: v.string() },
  handler: async (ctx, args) => {
    const { userId, task } = await ownTask(ctx, args.id);
    const done = task.status !== "done";
    await ctx.db.patch(task._id, {
      status: done ? "done" : "not_started",
      completedAt: done ? Date.now() : undefined,
    });
    await recomputeDayScore(ctx, userId, task.date);
  },
});

export const setStatus = mutation({
  args: {
    id: v.id("tasks"),
    status: taskStatusValidator,
    date: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, task } = await ownTask(ctx, args.id);
    await ctx.db.patch(task._id, {
      status: args.status,
      completedAt: args.status === "done" ? Date.now() : undefined,
    });
    await recomputeDayScore(ctx, userId, task.date);
  },
});

export const toggleAlarm = mutation({
  args: { id: v.id("tasks"), date: v.string() },
  handler: async (ctx, args) => {
    const { task } = await ownTask(ctx, args.id);
    await ctx.db.patch(task._id, { alarmSet: !task.alarmSet });
  },
});

export const reorder = mutation({
  args: { date: v.string(), orderedIds: v.array(v.id("tasks")) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const date = cleanDate(args.date);
    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", userId).eq("date", date),
      )
      .collect();
    const byId = new Map(tasks.map((task) => [task._id, task]));
    if (args.orderedIds.length !== tasks.length) {
      throw new Error("The task order is out of date.");
    }
    const seen = new Set<string>();
    for (const [index, id] of args.orderedIds.entries()) {
      if (seen.has(id) || !byId.has(id)) {
        throw new Error("The task order is out of date.");
      }
      seen.add(id);
      await ctx.db.patch(id, { order: index });
    }
  },
});

export const addSubtask = mutation({
  args: {
    id: v.id("tasks"),
    date: v.string(),
    subtaskId: v.string(),
    text: v.string(),
    points: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { task } = await ownTask(ctx, args.id);
    const subtaskId = args.subtaskId.trim();
    if (subtaskId.length === 0) {
      throw new Error("Invalid subtask id.");
    }
    const points = cleanSubtaskPoints(args.points);
    const existing = task.subtasks ?? [];
    await ctx.db.patch(task._id, {
      subtasks: [
        ...existing,
        {
          id: subtaskId,
          text: cleanSubtaskText(args.text),
          done: false,
          ...(points === undefined ? {} : { points }),
        },
      ],
    });
  },
});

export const toggleSubtask = mutation({
  args: {
    id: v.id("tasks"),
    date: v.string(),
    subtaskId: v.string(),
  },
  handler: async (ctx, args) => {
    const { task } = await ownTask(ctx, args.id);
    const existing = task.subtasks ?? [];
    await ctx.db.patch(task._id, {
      subtasks: existing.map((item) => {
        if (item.id !== args.subtaskId) {
          return item;
        }
        const done = !item.done;
        return {
          ...item,
          done,
          ...(item.status !== undefined
            ? { status: done ? ("done" as const) : ("not_started" as const) }
            : {}),
        };
      }),
    });
  },
});

export const setSubtaskStatus = mutation({
  args: {
    id: v.id("tasks"),
    date: v.string(),
    subtaskId: v.string(),
    status: taskStatusValidator,
  },
  handler: async (ctx, args) => {
    const { task } = await ownTask(ctx, args.id);
    const existing = task.subtasks ?? [];
    await ctx.db.patch(task._id, {
      subtasks: existing.map((item) =>
        item.id === args.subtaskId
          ? {
              ...item,
              status: args.status,
              done: args.status === "done",
            }
          : item,
      ),
    });
  },
});

export const removeSubtask = mutation({
  args: {
    id: v.id("tasks"),
    date: v.string(),
    subtaskId: v.string(),
  },
  handler: async (ctx, args) => {
    const { task } = await ownTask(ctx, args.id);
    const existing = task.subtasks ?? [];
    await ctx.db.patch(task._id, {
      subtasks: existing.filter((item) => item.id !== args.subtaskId),
    });
  },
});
