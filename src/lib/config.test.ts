import { describe, expect, it } from "vitest";
import {
  POINTS_PER_DAY,
  POINTS_PER_WEEK,
  WIN_MIN_POINTS,
  createDefaultPillars,
  DEFAULT_PILLAR_SETTINGS,
  POINT_WEIGHTS,
  TASK_POINTS,
} from "./config";

describe("config constants", () => {
  it("keeps the 20 / 120 / 50% rules", () => {
    expect(POINTS_PER_DAY).toBe(20);
    expect(POINTS_PER_WEEK).toBe(120);
    expect(WIN_MIN_POINTS).toBe(61);
  });

  it("uses the four hardness weights", () => {
    expect(TASK_POINTS).toEqual([8, 6, 4, 2]);
    expect(POINT_WEIGHTS.map((weight) => weight.points)).toEqual([
      8, 6, 4, 2,
    ]);
  });

  it("starts with three pillars whose targets fit the daily budget", () => {
    expect(DEFAULT_PILLAR_SETTINGS.map((pillar) => pillar.key)).toEqual([
      "career",
      "fitness",
      "intelligence",
    ]);
    const targets = DEFAULT_PILLAR_SETTINGS.reduce(
      (total, pillar) => total + pillar.dailyTarget,
      0,
    );
    expect(targets).toBe(POINTS_PER_DAY);
  });

  it("returns a fresh editable copy of the pillar defaults", () => {
    const first = createDefaultPillars();
    first[0].label = "Changed";
    expect(createDefaultPillars()[0].label).toBe("Career");
  });
});
