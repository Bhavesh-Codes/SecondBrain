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

describe("goals", () => {
  it("saves the primary goal and keeps fields a partial update omits", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "goal@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const bundle = await asUser.query(api.goals.goalsBundle);
    expect(bundle.primaryGoal).toBeNull();
    expect(bundle.deadlines).toEqual([]);
    expect(bundle.experiments).toEqual([]);
    expect(bundle.settings?.pillars).toHaveLength(3);

    await asUser.mutation(api.primaryGoal.set, {
      title: "Ship BRAIN",
      deadline: "2027-03-31",
      objective: "A calm daily system I actually use.",
      mustDo: "One deep block before anything else.",
    });

    // The Today strip edits only the title and deadline.
    await asUser.mutation(api.primaryGoal.set, {
      title: "Ship BRAIN v1",
      deadline: "2027-04-15",
    });

    const goal = (await asUser.query(api.goals.goalsBundle)).primaryGoal;
    expect(goal).toMatchObject({
      title: "Ship BRAIN v1",
      deadline: "2027-04-15",
      objective: "A calm daily system I actually use.",
      mustDo: "One deep block before anything else.",
    });

    await expect(
      asUser.mutation(api.primaryGoal.set, {
        title: "   ",
        deadline: "2027-04-15",
      }),
    ).rejects.toThrow("title");
    await expect(
      asUser.mutation(api.primaryGoal.set, {
        title: "Bad date",
        deadline: "15/04/2027",
      }),
    ).rejects.toThrow("Invalid deadline");
  });

  it("adds, completes and removes deadlines", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "deadline@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const later = await asUser.mutation(api.goals.addDeadline, {
      title: "File taxes",
      pillar: "career",
      dueDate: "2026-12-20",
      importance: "High",
      urgency: "Medium",
      milestones: [{ id: "m1", text: "Gather receipts", done: false }],
    });
    await asUser.mutation(api.goals.setMilestoneStatus, {
      id: later,
      milestoneId: "m1",
      status: "in_progress",
    });
    let withMilestone = await asUser.query(api.goals.goalsBundle);
    expect(
      withMilestone.deadlines.find((row) => row._id === later)?.milestones,
    ).toEqual([{ id: "m1", text: "Gather receipts", done: false, status: "in_progress" }]);
    await asUser.mutation(api.goals.setMilestoneStatus, {
      id: later,
      milestoneId: "m1",
      status: "done",
    });
    withMilestone = await asUser.query(api.goals.goalsBundle);
    expect(
      withMilestone.deadlines.find((row) => row._id === later)?.milestones,
    ).toEqual([{ id: "m1", text: "Gather receipts", done: true, status: "done" }]);
    const sooner = await asUser.mutation(api.goals.addDeadline, {
      title: "Renew passport",
      pillar: "intelligence",
      dueDate: "2026-12-05",
      importance: "Medium",
      urgency: "High",
    });

    let bundle = await asUser.query(api.goals.goalsBundle);
    expect(bundle.deadlines.map((row) => row.title)).toEqual([
      "Renew passport",
      "File taxes",
    ]);
    expect(bundle.deadlines[0]).toMatchObject({
      dueDate: "2026-12-05",
      importance: "Medium",
      urgency: "High",
      done: false,
    });

    await asUser.mutation(api.goals.toggleDeadlineDone, { id: later });
    bundle = await asUser.query(api.goals.goalsBundle);
    expect(bundle.deadlines.find((row) => row._id === later)?.done).toBe(true);

    await asUser.mutation(api.goals.removeDeadline, { id: sooner });
    bundle = await asUser.query(api.goals.goalsBundle);
    expect(bundle.deadlines.map((row) => row._id)).toEqual([later]);

    await expect(
      asUser.mutation(api.goals.addDeadline, {
        title: "No date",
        pillar: "career",
        dueDate: "tomorrow",
        importance: "High",
        urgency: "High",
      }),
    ).rejects.toThrow("due date");
    await expect(
      asUser.mutation(api.goals.addDeadline, {
        title: "  ",
        pillar: "career",
        dueDate: "2026-12-05",
        importance: "High",
        urgency: "High",
      }),
    ).rejects.toThrow("cannot be empty");
  });

  it("adds and removes experiments per column", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "experiment@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const works = await asUser.mutation(api.goals.addExperiment, {
      kind: "works",
      text: "Write before opening email",
    });
    const doesnt = await asUser.mutation(api.goals.addExperiment, {
      kind: "doesnt",
      text: "Late-night planning",
    });

    let bundle = await asUser.query(api.goals.goalsBundle);
    expect(bundle.experiments).toHaveLength(2);
    expect(
      bundle.experiments.filter((row) => row.kind === "works").map((row) => row.text),
    ).toEqual(["Write before opening email"]);

    await asUser.mutation(api.goals.removeExperiment, { id: works });
    bundle = await asUser.query(api.goals.goalsBundle);
    expect(bundle.experiments.map((row) => row._id)).toEqual([doesnt]);
  });

  it("keeps goals and deadlines private between accounts", async () => {
    const t = convexTest(schema, modules);
    const firstId = await makeUser(t, "goals-first@example.com");
    const secondId = await makeUser(t, "goals-second@example.com");
    const first = t.withIdentity({ subject: firstId });
    const second = t.withIdentity({ subject: secondId });

    await first.mutation(api.primaryGoal.set, {
      title: "First goal",
      deadline: "2027-01-01",
    });
    const deadline = await first.mutation(api.goals.addDeadline, {
      title: "First deadline",
      pillar: "fitness",
      dueDate: "2026-12-15",
      importance: "High",
      urgency: "High",
    });
    await first.mutation(api.goals.addExperiment, {
      kind: "works",
      text: "Private experiment",
    });

    const bundle = await second.query(api.goals.goalsBundle);
    expect(bundle.primaryGoal).toBeNull();
    expect(bundle.deadlines).toEqual([]);
    expect(bundle.experiments).toEqual([]);

    await expect(
      second.mutation(api.goals.toggleDeadlineDone, { id: deadline }),
    ).rejects.toThrow("not found");
    await expect(
      second.mutation(api.goals.removeDeadline, { id: deadline }),
    ).rejects.toThrow("not found");
  });
});
