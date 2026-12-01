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

describe("template, export/import, and focus", () => {
  it("loads and removes the starter template", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "template@example.com");
    const asUser = t.withIdentity({ subject: userId });

    await asUser.mutation(api.data.loadTemplate, { today: "2026-12-01" });
    let today = await asUser.query(api.today.todayBundle, {
      date: "2026-12-01",
    });
    expect(today.tasks).toHaveLength(4);
    expect(today.settings?.onboardingDone).toBe(true);

    await asUser.mutation(api.data.removeTemplate, {});
    today = await asUser.query(api.today.todayBundle, {
      date: "2026-12-01",
    });
    expect(today.tasks).toHaveLength(0);
    expect(today.primaryGoal).toBeNull();
  });

  it("exports and re-imports data in two passes with remapped cross-references", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "export@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const taskId = await asUser.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Ship phase 7",
      pillar: "career",
      points: 8,
      startTime: "08:00",
      until: "10:00",
      alarmSet: false,
    });
    await asUser.mutation(api.tasks.toggleDone, {
      id: taskId,
      date: "2026-12-01",
    });

    const dropId = await asUser.mutation(api.mind.addDataDrop, {
      date: "2026-12-01",
      text: "Checked phone",
    });
    const problemId = await asUser.mutation(api.mind.investigateDataDrop, {
      id: dropId,
    });
    await asUser.mutation(api.mind.updateProblem, {
      id: problemId,
      solution: "Put phone in drawer.",
    });
    await asUser.mutation(api.mind.promoteProblemToRule, { id: problemId });

    const exported = await asUser.query(api.data.exportAll, {});
    await asUser.mutation(api.data.deleteAllData, { confirmation: "DELETE" });

    let mindAfterDelete = await asUser.query(api.mind.mindBundle, {});
    expect(mindAfterDelete.problems).toHaveLength(0);

    await asUser.mutation(api.data.importAll, { payload: exported });

    const mindAfterImport = await asUser.query(api.mind.mindBundle, {});
    expect(mindAfterImport.problems).toHaveLength(1);
    expect(mindAfterImport.dataDrops).toHaveLength(1);
    expect(mindAfterImport.manualItems).toHaveLength(1);

    const importedProblem = mindAfterImport.problems[0];
    const importedDrop = mindAfterImport.dataDrops[0];
    const importedRule = mindAfterImport.manualItems[0];

    expect(importedDrop?.problemId).toBe(importedProblem?._id);
    expect(importedProblem?.sourceDropId).toBe(importedDrop?._id);
    expect(importedProblem?.promotedRuleId).toBe(importedRule?._id);
    expect(importedRule?.sourceProblemId).toBe(importedProblem?._id);

    const scores = await t.run((ctx) => ctx.db.query("dayScores").collect());
    expect(scores).toHaveLength(1);
    expect(scores[0]?.score).toBe(8);
  });

  it("enforces one active focus session and completes cleanly without ticking the task", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "focus@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const taskId = await asUser.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Deep focus",
      pillar: "career",
      points: 8,
      startTime: "09:00",
      until: "10:00",
      alarmSet: false,
    });

    const sessionId = await asUser.mutation(api.focus.start, {
      plannedMinutes: 25,
      taskId,
    });

    await expect(
      asUser.mutation(api.focus.start, { plannedMinutes: 25 }),
    ).rejects.toThrow("Finish or cancel");

    await asUser.mutation(api.focus.pause, { id: sessionId });
    await asUser.mutation(api.focus.resume, { id: sessionId });
    await asUser.mutation(api.focus.complete, { id: sessionId });

    const bundle = await asUser.query(api.today.todayBundle, {
      date: "2026-12-01",
    });
    expect(bundle.activeFocus).toBeNull();
    expect(bundle.latestCompletedFocus?._id).toBe(sessionId);
    expect(bundle.tasks[0]?.status).toBe("not_started");
  });

  it("isolates focus sessions and exports per account", async () => {
    const t = convexTest(schema, modules);
    const firstId = await makeUser(t, "owner@example.com");
    const secondId = await makeUser(t, "other@example.com");
    const first = t.withIdentity({ subject: firstId });
    const second = t.withIdentity({ subject: secondId });

    const taskId = await first.mutation(api.tasks.create, {
      date: "2026-12-01",
      title: "Owner task",
      pillar: "career",
      points: 8,
      startTime: "08:00",
      until: "09:00",
      alarmSet: false,
    });
    const sessionId = await first.mutation(api.focus.start, {
      plannedMinutes: 25,
      taskId,
    });

    await expect(
      second.mutation(api.focus.start, { plannedMinutes: 25, taskId }),
    ).rejects.toThrow("Task not found");
    await expect(
      second.mutation(api.focus.pause, { id: sessionId }),
    ).rejects.toThrow("Focus session not found");
    await expect(
      second.mutation(api.focus.complete, { id: sessionId }),
    ).rejects.toThrow("Focus session not found");
    await expect(
      second.mutation(api.focus.cancel, { id: sessionId }),
    ).rejects.toThrow("Focus session not found");

    const secondExport = await second.query(api.data.exportAll, {});
    expect(secondExport.tasks).toHaveLength(0);
    expect(secondExport.focusSessions).toHaveLength(0);
  });
});
