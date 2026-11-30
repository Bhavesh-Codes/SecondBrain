import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

describe("settings", () => {
  it("creates one default row per account and is idempotent", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert("users", { email: "one@example.com" }),
    );
    const asUser = t.withIdentity({ subject: userId });

    const first = await asUser.mutation(api.settings.ensure, {
      timezone: "Asia/Kolkata",
    });
    const second = await asUser.mutation(api.settings.ensure, {
      timezone: "Asia/Kolkata",
    });
    expect(second).toBe(first);

    const rows = await t.run((ctx) => ctx.db.query("settings").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId,
      timezone: "Asia/Kolkata",
      wakeUpTime: "06:00",
      theme: "light",
      onboardingDone: false,
    });
    expect(rows[0]?.pillars.map((pillar) => pillar.key)).toEqual([
      "career",
      "fitness",
      "intelligence",
    ]);
  });

  it("keeps two accounts' settings separate", async () => {
    const t = convexTest(schema, modules);
    const firstUser = await t.run((ctx) =>
      ctx.db.insert("users", { email: "first@example.com" }),
    );
    const secondUser = await t.run((ctx) =>
      ctx.db.insert("users", { email: "second@example.com" }),
    );
    const first = t.withIdentity({ subject: firstUser });
    const second = t.withIdentity({ subject: secondUser });

    await first.mutation(api.settings.ensure, { timezone: "UTC" });
    await second.mutation(api.settings.ensure, { timezone: "UTC" });
    await first.mutation(api.settings.update, { wakeUpTime: "05:30" });

    expect(await first.query(api.settings.current)).toMatchObject({
      userId: firstUser,
      wakeUpTime: "05:30",
    });
    expect(await second.query(api.settings.current)).toMatchObject({
      userId: secondUser,
      wakeUpTime: "06:00",
    });

    const all = await t.run((ctx) => ctx.db.query("settings").collect());
    expect(all).toHaveLength(2);
    expect(all.find((row) => row.userId === secondUser)?.wakeUpTime).toBe(
      "06:00",
    );
  });

  it("rejects unauthenticated access", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(api.settings.ensure, { timezone: "UTC" }),
    ).rejects.toThrow("Not signed in");
  });

  it("falls back to UTC for an unknown timezone", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert("users", { email: "tz@example.com" }),
    );
    await t
      .withIdentity({ subject: userId })
      .mutation(api.settings.ensure, { timezone: "Mars/Olympus" });
    const settings = await t
      .withIdentity({ subject: userId })
      .query(api.settings.current);
    expect(settings?.timezone).toBe("UTC");
  });
});
