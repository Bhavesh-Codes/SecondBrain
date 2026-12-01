import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

async function makeUser(
  t: ReturnType<typeof convexTest>,
  email: string,
): Promise<string> {
  const id = await t.run((ctx) => ctx.db.insert("users", { email }));
  await t
    .withIdentity({ subject: id })
    .mutation(api.settings.ensure, { timezone: "UTC" });
  return id;
}

describe("today", () => {
  it("rolls task completion into the day score, capped at 20", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "score@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const first = await asUser.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Deep work",
      pillar: "career",
      points: 8,
      startTime: "07:00",
      until: "09:30",
      alarmSet: false,
    });
    await asUser.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Sprint",
      pillar: "career",
      points: 8,
      startTime: "11:00",
      until: "12:30",
      alarmSet: false,
    });
    await asUser.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Read",
      pillar: "intelligence",
      points: 6,
      startTime: "21:00",
      until: "22:00",
      alarmSet: false,
    });

    let scores = await t.run((ctx) => ctx.db.query("dayScores").collect());
    expect(scores).toHaveLength(1);
    expect(scores[0]).toMatchObject({
      date: "2026-12-01",
      weekStart: "2026-11-30",
      score: 0,
      hasTasks: true,
    });

    await asUser.mutation(api.tasks.toggleDone, {
      id: first,
      date: "2026-12-01",
    });
    scores = await t.run((ctx) => ctx.db.query("dayScores").collect());
    expect(scores[0]?.score).toBe(8);

    for (const task of await asUser.query(api.today.todayBundle, {
      date: "2026-12-01",
    }).then((bundle) => bundle.tasks.filter((row) => row._id !== first))) {
      await asUser.mutation(api.tasks.setStatus, {
        id: task._id,
        status: "done",
        date: "2026-12-01",
      });
    }
    scores = await t.run((ctx) => ctx.db.query("dayScores").collect());
    expect(scores[0]?.score).toBe(20);
  });

  it("never awards points on Sunday", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "sunday@example.com");
    const asUser = t.withIdentity({ subject: userId });
    const id = await asUser.mutation(api.tasks.create, {
      date: "2026-12-06",
      title: "Sunday task",
      pillar: "fitness",
      points: 8,
      startTime: "09:00",
      until: "10:00",
      alarmSet: false,
    });
    await asUser.mutation(api.tasks.toggleDone, {
      id,
      date: "2026-12-06",
    });
    const scores = await t.run((ctx) => ctx.db.query("dayScores").collect());
    expect(scores[0]).toMatchObject({
      date: "2026-12-06",
      weekStart: "2026-11-30",
      score: 0,
    });
  });

  it("removes the rollup when the last task is deleted", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "delete@example.com");
    const asUser = t.withIdentity({ subject: userId });
    const id = await asUser.mutation(api.tasks.create, {
      date: "2026-12-02",
      title: "One task",
      pillar: "career",
      points: 4,
      startTime: "10:00",
      until: "11:00",
      alarmSet: false,
    });
    await asUser.mutation(api.tasks.remove, { id, date: "2026-12-02" });
    const scores = await t.run((ctx) => ctx.db.query("dayScores").collect());
    expect(scores).toHaveLength(0);
  });

  it("hands tomorrow's lock into today in one tap", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "lock@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await asUser.mutation(api.tomorrowLocks.set, {
      targetDate: "2026-12-07",
      title: "Ship the draft",
      startTime: "06:30",
      alarmSet: true,
    });
    const before = await asUser.query(api.today.todayBundle, {
      date: "2026-12-07",
    });
    expect(before.todayLock).toMatchObject({
      title: "Ship the draft",
      startTime: "06:30",
      alarmSet: true,
      pillar: "career",
      points: 8,
    });

    await asUser.mutation(api.tomorrowLocks.scheduleIntoToday, {
      today: "2026-12-07",
    });
    const after = await asUser.query(api.today.todayBundle, {
      date: "2026-12-07",
    });
    expect(after.todayLock).toBeNull();
    expect(after.tasks).toHaveLength(1);
    expect(after.tasks[0]).toMatchObject({
      title: "Ship the draft",
      startTime: "06:30",
      alarmSet: true,
      status: "not_started",
    });
    const locks = await t.run((ctx) => ctx.db.query("tomorrowLocks").collect());
    expect(locks[0]?.scheduledTaskId).toBe(after.tasks[0]?._id);
  });

  it("expires only unscheduled locks from past days", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "expire@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await asUser.mutation(api.tomorrowLocks.set, {
      targetDate: "2026-12-01",
      title: "Old lock",
      startTime: "07:00",
      alarmSet: false,
    });
    await asUser.mutation(api.tomorrowLocks.set, {
      targetDate: "2026-12-02",
      title: "New lock",
      startTime: "07:00",
      alarmSet: false,
    });
    const removed = await asUser.mutation(api.tomorrowLocks.expirePast, {
      today: "2026-12-02",
    });
    expect(removed).toBe(1);
    const locks = await t.run((ctx) => ctx.db.query("tomorrowLocks").collect());
    expect(locks.map((lock) => lock.title)).toEqual(["New lock"]);
  });

  it("keeps one account's tasks and locks private", async () => {
    const t = convexTest(schema, modules);
    const firstId = await makeUser(t, "first@example.com");
    const secondId = await makeUser(t, "second@example.com");
    const first = t.withIdentity({ subject: firstId });
    const second = t.withIdentity({ subject: secondId });

    const firstTask = await first.mutation(api.tasks.create, {
      date: "2026-12-03",
      title: "Private task",
      pillar: "career",
      points: 8,
      startTime: "08:00",
      until: "09:00",
      alarmSet: false,
    });
    await first.mutation(api.tomorrowLocks.set, {
      targetDate: "2026-12-04",
      title: "Private lock",
      startTime: "08:00",
      alarmSet: false,
    });

    const secondBundle = await second.query(api.today.todayBundle, {
      date: "2026-12-03",
    });
    expect(secondBundle.tasks).toHaveLength(0);
    expect(secondBundle.todayLock).toBeNull();

    await expect(
      second.mutation(api.tasks.toggleDone, {
        id: firstTask,
        date: "2026-12-03",
      }),
    ).rejects.toThrow("Task not found");
    await expect(
      second.mutation(api.tasks.remove, {
        id: firstTask,
        date: "2026-12-03",
      }),
    ).rejects.toThrow("Task not found");
  });

  it("supports subtasks with optional sub-points added at creation or later", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "subtasks@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const taskId = await asUser.mutation(api.tasks.create, {
      date: "2026-12-04",
      title: "Build feature",
      pillar: "career",
      points: 8,
      startTime: "09:00",
      until: "11:00",
      alarmSet: false,
      subtasks: [{ id: "s1", text: "Design schema", done: false, points: 2 }],
    });

    await asUser.mutation(api.tasks.addSubtask, {
      id: taskId,
      date: "2026-12-04",
      subtaskId: "s2",
      text: "Write tests",
      points: 3,
    });
    await asUser.mutation(api.tasks.toggleSubtask, {
      id: taskId,
      date: "2026-12-04",
      subtaskId: "s1",
    });

    let bundle = await asUser.query(api.today.todayBundle, {
      date: "2026-12-04",
    });
    expect(bundle.tasks[0]?.subtasks).toEqual([
      { id: "s1", text: "Design schema", done: true, points: 2 },
      { id: "s2", text: "Write tests", done: false, points: 3 },
    ]);

    await asUser.mutation(api.tasks.removeSubtask, {
      id: taskId,
      date: "2026-12-04",
      subtaskId: "s1",
    });
    bundle = await asUser.query(api.today.todayBundle, {
      date: "2026-12-04",
    });
    await asUser.mutation(api.tasks.setSubtaskStatus, {
      id: taskId,
      date: "2026-12-04",
      subtaskId: "s2",
      status: "in_progress",
    });
    bundle = await asUser.query(api.today.todayBundle, {
      date: "2026-12-04",
    });
    expect(bundle.tasks[0]?.subtasks).toEqual([
      { id: "s2", text: "Write tests", done: false, status: "in_progress", points: 3 },
    ]);

    await asUser.mutation(api.tasks.setSubtaskStatus, {
      id: taskId,
      date: "2026-12-04",
      subtaskId: "s2",
      status: "done",
    });
    bundle = await asUser.query(api.today.todayBundle, {
      date: "2026-12-04",
    });
    expect(bundle.tasks[0]?.subtasks).toEqual([
      { id: "s2", text: "Write tests", done: true, status: "done", points: 3 },
    ]);
  });
});
