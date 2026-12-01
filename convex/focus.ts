import { v } from "convex/values";
import { internalMutation, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { requireUserId } from "./lib/auth";

async function cancelScheduledJob(
  ctx: MutationCtx,
  scheduledJobId: string | undefined,
) {
  if (!scheduledJobId) {
    return;
  }
  try {
    await ctx.scheduler.cancel(scheduledJobId as Id<"_scheduled_functions">);
  } catch {
    // Ignore if the scheduled job already ran or was cancelled.
  }
}

async function finishSession(
  ctx: MutationCtx,
  sessionId: Id<"focusSessions">,
  status: "completed" | "cancelled",
  now: number,
) {
  const session = await ctx.db.get(sessionId);
  if (
    session === null ||
    (session.status !== "running" && session.status !== "paused")
  ) {
    return;
  }

  await cancelScheduledJob(ctx, session.scheduledJobId);

  const effectiveNow =
    session.status === "paused" && session.pausedAt !== undefined
      ? session.pausedAt
      : now;
  const rawElapsed = Math.max(
    0,
    Math.floor(
      (effectiveNow - session.startedAt - session.accumulatedPausedMs) / 1000,
    ),
  );
  const elapsedSeconds =
    status === "completed"
      ? Math.min(session.plannedSeconds, Math.max(rawElapsed, 0))
      : rawElapsed;

  await ctx.db.patch(session._id, {
    status,
    endedAt: now,
    elapsedSeconds,
    scheduledJobId: undefined,
  });

  if (session.taskId !== undefined && elapsedSeconds > 0) {
    const task = await ctx.db.get(session.taskId);
    if (task !== null && task.userId === session.userId) {
      await ctx.db.patch(task._id, {
        focusSeconds: task.focusSeconds + elapsedSeconds,
      });
    }
  }
}

export const start = mutation({
  args: {
    plannedMinutes: v.number(),
    taskId: v.optional(v.id("tasks")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (
      !Number.isFinite(args.plannedMinutes) ||
      args.plannedMinutes < 1 ||
      args.plannedMinutes > 240
    ) {
      throw new Error("Focus duration must be between 1 and 240 minutes.");
    }
    const plannedSeconds = Math.round(args.plannedMinutes * 60);

    if (args.taskId !== undefined) {
      const task = await ctx.db.get(args.taskId);
      if (task === null || task.userId !== userId) {
        throw new Error("Task not found.");
      }
    }

    const existingRunning = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_status", (q) =>
        q.eq("userId", userId).eq("status", "running"),
      )
      .first();
    const existingPaused = await ctx.db
      .query("focusSessions")
      .withIndex("by_user_status", (q) =>
        q.eq("userId", userId).eq("status", "paused"),
      )
      .first();
    if (existingRunning !== null || existingPaused !== null) {
      throw new Error("Finish or cancel the active focus session first.");
    }

    const now = Date.now();
    const sessionId = await ctx.db.insert("focusSessions", {
      userId,
      ...(args.taskId !== undefined ? { taskId: args.taskId } : {}),
      plannedSeconds,
      startedAt: now,
      status: "running",
      accumulatedPausedMs: 0,
      elapsedSeconds: 0,
    });

    const jobId = await ctx.scheduler.runAt(
      now + plannedSeconds * 1000,
      internal.focus.autoComplete,
      { sessionId },
    );
    await ctx.db.patch(sessionId, { scheduledJobId: String(jobId) });
    return sessionId;
  },
});

export const pause = mutation({
  args: { id: v.id("focusSessions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.id);
    if (session === null || session.userId !== userId) {
      throw new Error("Focus session not found.");
    }
    if (session.status !== "running") {
      return;
    }
    await cancelScheduledJob(ctx, session.scheduledJobId);
    const now = Date.now();
    const elapsedSeconds = Math.max(
      0,
      Math.floor((now - session.startedAt - session.accumulatedPausedMs) / 1000),
    );
    await ctx.db.patch(session._id, {
      status: "paused",
      pausedAt: now,
      elapsedSeconds,
      scheduledJobId: undefined,
    });
  },
});

export const resume = mutation({
  args: { id: v.id("focusSessions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.id);
    if (session === null || session.userId !== userId) {
      throw new Error("Focus session not found.");
    }
    if (session.status !== "paused" || session.pausedAt === undefined) {
      return;
    }
    const now = Date.now();
    const pausedDelta = Math.max(0, now - session.pausedAt);
    const accumulatedPausedMs = session.accumulatedPausedMs + pausedDelta;
    const elapsedMs = Math.max(0, now - session.startedAt - accumulatedPausedMs);
    const remainingMs = Math.max(0, session.plannedSeconds * 1000 - elapsedMs);

    if (remainingMs === 0) {
      await ctx.db.patch(session._id, {
        status: "running",
        pausedAt: undefined,
        accumulatedPausedMs,
      });
      await finishSession(ctx, session._id, "completed", now);
      return;
    }

    const jobId = await ctx.scheduler.runAt(
      now + remainingMs,
      internal.focus.autoComplete,
      { sessionId: session._id },
    );
    await ctx.db.patch(session._id, {
      status: "running",
      pausedAt: undefined,
      accumulatedPausedMs,
      scheduledJobId: String(jobId),
    });
  },
});

export const complete = mutation({
  args: { id: v.id("focusSessions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.id);
    if (session === null || session.userId !== userId) {
      throw new Error("Focus session not found.");
    }
    await finishSession(ctx, session._id, "completed", Date.now());
  },
});

export const cancel = mutation({
  args: { id: v.id("focusSessions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.id);
    if (session === null || session.userId !== userId) {
      throw new Error("Focus session not found.");
    }
    await finishSession(ctx, session._id, "cancelled", Date.now());
  },
});

export const autoComplete = internalMutation({
  args: { sessionId: v.id("focusSessions") },
  handler: async (ctx, args) => {
    await finishSession(ctx, args.sessionId, "completed", Date.now());
  },
});
