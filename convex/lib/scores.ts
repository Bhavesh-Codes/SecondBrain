import { POINTS_PER_DAY } from "../../src/lib/config";
import { isSunday, weekStart } from "../../src/lib/dates";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

/**
 * Rebuilds the rollup row for one day from its tasks. Called transactionally
 * inside every task mutation so weekly scores never rescan history.
 */
export async function recomputeDayScore(
  ctx: MutationCtx,
  userId: Id<"users">,
  date: string,
): Promise<void> {
  const tasks = await ctx.db
    .query("tasks")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .collect();
  const existing = await ctx.db
    .query("dayScores")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .first();

  if (tasks.length === 0) {
    if (existing !== null) {
      await ctx.db.delete(existing._id);
    }
    return;
  }

  const raw = isSunday(date)
    ? 0
    : tasks.reduce(
        (total, task) => total + (task.status === "done" ? task.points : 0),
        0,
      );
  const score = Math.min(POINTS_PER_DAY, raw);
  const row = {
    userId,
    date,
    weekStart: weekStart(date),
    score,
    hasTasks: true,
  };

  if (existing !== null) {
    await ctx.db.patch(existing._id, row);
  } else {
    await ctx.db.insert("dayScores", row);
  }
}
