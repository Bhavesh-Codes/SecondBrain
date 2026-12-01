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

describe("mind", () => {
  it("manages operating manual items and validates visualization URLs", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "manual@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const ruleId = await asUser.mutation(api.mind.addManualItem, {
      section: "rules",
      text: "Protect the first 2 hours.",
    });
    const affirmationId = await asUser.mutation(api.mind.addManualItem, {
      section: "affirmations",
      text: "I execute calmly regardless of mood.",
    });
    const purposeId = await asUser.mutation(api.mind.addManualItem, {
      section: "purpose",
      text: "Build something lasting.",
    });
    await asUser.mutation(api.mind.toggleManualPurpose, { id: purposeId });
    await asUser.mutation(api.mind.updateManualItem, {
      id: ruleId,
      text: "Protect the first 3 hours.",
    });

    await expect(
      asUser.mutation(api.mind.addManualItem, {
        section: "visualization",
        text: "Bad link",
        url: "javascript:alert(1)",
      }),
    ).rejects.toThrow("http:// or https://");

    await asUser.mutation(api.mind.addManualItem, {
      section: "visualization",
      text: "Vision board",
      url: "https://example.com/vision",
    });

    const bundle = await asUser.query(api.mind.mindBundle, {});
    expect(bundle.manualItems).toHaveLength(4);
    expect(bundle.manualItems.find((i) => i._id === affirmationId)?.section).toBe(
      "affirmations",
    );
    expect(bundle.manualItems.find((i) => i._id === ruleId)?.text).toBe(
      "Protect the first 3 hours.",
    );
    expect(bundle.manualItems.find((i) => i._id === purposeId)?.done).toBe(
      true,
    );
  });

  it("investigates a data drop once and avoids duplicate Sherlock cases", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "drop@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const dropId = await asUser.mutation(api.mind.addDataDrop, {
      date: "2026-12-01",
      text: "Scrolled phone for 30m after lunch.",
    });

    const firstCaseId = await asUser.mutation(api.mind.investigateDataDrop, {
      id: dropId,
    });
    const secondCaseId = await asUser.mutation(api.mind.investigateDataDrop, {
      id: dropId,
    });
    expect(secondCaseId).toBe(firstCaseId);

    const bundle = await asUser.query(api.mind.mindBundle, {});
    expect(bundle.problems).toHaveLength(1);
    expect(bundle.problems[0]).toMatchObject({
      _id: firstCaseId,
      issue: "Scrolled phone for 30m after lunch.",
      source: "drop",
      sourceDropId: dropId,
      status: "open",
    });
    expect(bundle.dataDrops[0]?.problemId).toBe(firstCaseId);
  });

  it("promotes a Sherlock solution to Read Everyday only once", async () => {
    const t = convexTest(schema, modules);
    const userId = await makeUser(t, "promote@example.com");
    const asUser = t.withIdentity({ subject: userId });

    const problemId = await asUser.mutation(api.mind.addProblem, {
      issue: "Late start on deep work",
      trigger: "Checking email first",
      underlyingNeed: "Feeling caught up",
      dailyPattern: true,
      emotionalImpact: 65,
      longTermHarm: "Drifts career output",
      solution: "Leave phone in another room until 10:00.",
    });

    const firstRuleId = await asUser.mutation(api.mind.promoteProblemToRule, {
      id: problemId,
    });
    const secondRuleId = await asUser.mutation(api.mind.promoteProblemToRule, {
      id: problemId,
    });
    expect(secondRuleId).toBe(firstRuleId);

    const bundle = await asUser.query(api.mind.mindBundle, {});
    const rules = bundle.manualItems.filter((item) => item.section === "rules");
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({
      _id: firstRuleId,
      text: "Leave phone in another room until 10:00.",
      sourceProblemId: problemId,
    });
    expect(bundle.problems[0]?.promotedRuleId).toBe(firstRuleId);
  });

  it("creates a messup Sherlock case and keeps mind data private per user", async () => {
    const t = convexTest(schema, modules);
    const firstId = await makeUser(t, "first@example.com");
    const secondId = await makeUser(t, "second@example.com");
    const first = t.withIdentity({ subject: firstId });
    const second = t.withIdentity({ subject: secondId });

    const caseId = await first.mutation(api.mind.submitMessUp, {
      issue: "Skipped gym",
      underlyingNeed: "Too tired after late night",
      solution: "Pack bag the night before",
    });

    const firstBundle = await first.query(api.mind.mindBundle, {});
    expect(firstBundle.problems[0]).toMatchObject({
      _id: caseId,
      source: "messup",
      status: "open",
    });

    const secondBundle = await second.query(api.mind.mindBundle, {});
    expect(secondBundle.problems).toHaveLength(0);

    await expect(
      second.mutation(api.mind.promoteProblemToRule, { id: caseId }),
    ).rejects.toThrow("Sherlock case not found");
  });
});
