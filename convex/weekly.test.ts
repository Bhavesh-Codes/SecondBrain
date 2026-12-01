import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

async function makeUser(
  t: ReturnType<typeof convexTest>,
  email: string,
): Promise<Id<"users">> {
  const id = await t.run((ctx) => ctx.db.insert("users", { email }));
  await t
    .withIdentity({ subject: id })
    .mutation(api.settings.ensure, { timezone: "UTC" });
  return id;
}

describe("weekly", () => {
  it("clones last week into an empty week and resets execution state", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "clone@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const source = await asUser.mutation(api.tasks.create, {
      date: "2026-11-23",
      title: "Deep work",
      pillar: "career",
      points: 8,
      startTime: "07:00",
      until: "09:30",
      alarmSet: true,
      subtasks: [
        { id: "s1", text: "Outline", done: true, points: 2 },
      ],
    });
    await asUser.mutation(api.tasks.setStatus, {
      id: source,
      status: "done",
      date: "2026-11-23",
    });
    await t.run((ctx) =>
      ctx.db.patch(source, { focusSeconds: 1200 }),
    );
    await asUser.mutation(api.tasks.create, {
      date: "2026-11-25",
      title: "Strength",
      pillar: "fitness",
      points: 4,
      alarmSet: false,
    });

    const count = await asUser.mutation(api.weekly.cloneLastWeek, {
      weekStartDate: "2026-11-30",
    });
    expect(count).toBe(2);

    const bundle = await asUser.query(api.weekly.weekBundle, {
      weekStartDate: "2026-11-30",
    });
    expect(bundle.weekStart).toBe("2026-11-30");
    expect(bundle.tasks).toHaveLength(2);
    const cloned = bundle.tasks.find((task) => task.title === "Deep work");
    expect(cloned).toMatchObject({
      date: "2026-11-30",
      title: "Deep work",
      pillar: "career",
      points: 8,
      startTime: "07:00",
      until: "09:30",
      alarmSet: true,
      status: "not_started",
      focusSeconds: 0,
    });
    expect(cloned?.completedAt).toBeUndefined();
    expect(cloned?.subtasks).toEqual([
      { id: "s1", text: "Outline", done: false, points: 2 },
    ]);
    expect(bundle.tasks.find((task) => task.title === "Strength")?.date).toBe(
      "2026-12-02",
    );

    const scores = await t.run((ctx) =>
      ctx.db
        .query("dayScores")
        .withIndex("by_user_week", (q) =>
          q.eq("userId", userId).eq("weekStart", "2026-11-30"),
        )
        .collect(),
    );
    expect(scores.every((row) => row.score === 0 && row.hasTasks)).toBe(true);
    expect(scores).toHaveLength(2);

    await asUser.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Existing",
      pillar: "career",
      points: 2,
      alarmSet: false,
    });
    await expect(
      asUser.mutation(api.weekly.cloneLastWeek, {
        weekStartDate: "2026-11-30",
      }),
    ).rejects.toThrow("already has tasks");
  });

  it("refuses to clone when last week has no tasks", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "empty-clone@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await expect(
      asUser.mutation(api.weekly.cloneLastWeek, {
        weekStartDate: "2026-12-07",
      }),
    ).rejects.toThrow("no tasks to clone");
  });

  it("saves, updates and deletes a Sunday review", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "review@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await asUser.mutation(api.weekly.saveReview, {
      weekStartDate: "2026-11-30",
      shortcoming: "Skipped the hardest block.",
      rootReason: "Started with easy admin.",
    });
    let bundle = await asUser.query(api.weekly.weekBundle, {
      weekStartDate: "2026-11-30",
    });
    expect(bundle.review).toMatchObject({
      shortcoming: "Skipped the hardest block.",
      rootReason: "Started with easy admin.",
    });

    await asUser.mutation(api.weekly.saveReview, {
      weekStartDate: "2026-11-30",
      shortcoming: "Skipped two blocks.",
      rootReason: "No alarm set.",
    });
    bundle = await asUser.query(api.weekly.weekBundle, {
      weekStartDate: "2026-11-30",
    });
    expect(bundle.review).toMatchObject({
      shortcoming: "Skipped two blocks.",
      rootReason: "No alarm set.",
    });

    await expect(
      asUser.mutation(api.weekly.saveReview, {
        weekStartDate: "2026-11-30",
        shortcoming: "  ",
        rootReason: "",
      }),
    ).rejects.toThrow("Write the shortcoming");

    await asUser.mutation(api.weekly.deleteReview, {
      weekStartDate: "2026-11-30",
    });
    bundle = await asUser.query(api.weekly.weekBundle, {
      weekStartDate: "2026-11-30",
    });
    expect(bundle.review).toBeNull();
  });

  it("builds the review log newest first with live scores and win state", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "log@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await t.run(async (ctx) => {
      const rows = [
        { weekStart: "2026-11-16", date: "2026-11-16", score: 20 },
        { weekStart: "2026-11-16", date: "2026-11-17", score: 20 },
        { weekStart: "2026-11-16", date: "2026-11-18", score: 20 },
        { weekStart: "2026-11-16", date: "2026-11-19", score: 1 },
        { weekStart: "2026-11-23", date: "2026-11-23", score: 8 },
      ];
      for (const row of rows) {
        await ctx.db.insert("dayScores", {
          userId,
          ...row,
          hasTasks: true,
        });
      }
    });
    await asUser.mutation(api.weekly.saveReview, {
      weekStartDate: "2026-11-23",
      shortcoming: "Late starts.",
      rootReason: "Phone in bed.",
    });

    const log = await asUser.query(api.weekly.reviewLog);
    expect(log.map((entry) => entry.weekStart)).toEqual([
      "2026-11-23",
      "2026-11-16",
    ]);
    expect(log[0]).toMatchObject({
      points: 8,
      percentage: 6.7,
      win: false,
      shortcoming: "Late starts.",
      rootReason: "Phone in bed.",
    });
    expect(log[1]).toMatchObject({
      points: 61,
      percentage: 50.8,
      win: true,
      shortcoming: "",
    });

    await asUser.mutation(api.weekly.deleteReview, {
      weekStartDate: "2026-11-23",
    });
    const afterDelete = await asUser.query(api.weekly.reviewLog);
    expect(afterDelete.map((entry) => entry.weekStart)).toEqual([
      "2026-11-23",
      "2026-11-16",
    ]);
    expect(afterDelete[0]?.shortcoming).toBe("");
  });

  it("returns the week bundle for any date in the week", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "bundle@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await asUser.mutation(api.tasks.create, {
      date: "2026-12-02",
      title: "Midweek task",
      pillar: "intelligence",
      points: 4,
      alarmSet: false,
    });
    await asUser.mutation(api.weeklyPriorities.add, {
      weekStart: "2026-11-30",
      text: "Ship weekly view",
    });
    await asUser.mutation(api.weeklyPriorities.add, {
      weekStart: "2026-12-07",
      text: "Plan next week",
    });

    const bundle = await asUser.query(api.weekly.weekBundle, {
      weekStartDate: "2026-12-03",
    });
    expect(bundle.weekStart).toBe("2026-11-30");
    expect(bundle.days).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(bundle.tasks.map((task) => task.title)).toEqual(["Midweek task"]);
    expect(bundle.weeklyPriorities.map((item) => item.text)).toEqual([
      "Ship weekly view",
    ]);
    expect(bundle.nextWeekPriorities.map((item) => item.text)).toEqual([
      "Plan next week",
    ]);
    expect(bundle.settings?.pillars).toHaveLength(3);
  });

  it("keeps one account's week private", async () => {
    const t = convexTest(schema, modules);
    const firstId = await makeUser(t, "week-first@example.com");
    const secondId = await makeUser(t, "week-second@example.com");
    const first = t.withIdentity({ subject: firstId });
    const second = t.withIdentity({ subject: secondId });

    await first.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Private",
      pillar: "career",
      points: 8,
      alarmSet: false,
    });

    const secondBundle = await second.query(api.weekly.weekBundle, {
      weekStartDate: "2026-11-30",
    });
    expect(secondBundle.tasks).toHaveLength(0);
    expect(secondBundle.review).toBeNull();
  });
});
