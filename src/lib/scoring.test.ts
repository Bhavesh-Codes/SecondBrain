import { describe, expect, it } from "vitest";
import { createDefaultPillars } from "./config";
import {
  dayScore,
  deadlineCountdown,
  derivePriority,
  donePoints,
  hasOverlappingBlocks,
  isInvalidTimeBlock,
  isOverPlanned,
  isWin,
  overlappingBlockCount,
  pillarBreakdown,
  plannedPoints,
  scoredDayCount,
  taskEarnedPoints,
  timeBlockedHours,
  timeBlockedMinutes,
  totalFocusMinutes,
  unassignedHours,
  weekPercentage,
  weekScore,
  type ScorableTask,
} from "./scoring";

function task(overrides: Partial<ScorableTask> = {}): ScorableTask {
  return {
    date: "2026-12-01",
    pillar: "career",
    points: 8,
    status: "done",
    ...overrides,
  };
}

describe("points", () => {
  it("never scores a task dated on Sunday", () => {
    expect(taskEarnedPoints(task({ date: "2026-12-06" }))).toBe(0);
    expect(
      dayScore([
        task({ date: "2026-12-06", points: 8 }),
        task({ date: "2026-12-06", points: 4 }),
      ]),
    ).toBe(0);
  });

  it("only earns points for done tasks", () => {
    expect(taskEarnedPoints(task({ status: "in_progress" }))).toBe(0);
    expect(taskEarnedPoints(task({ status: "not_started" }))).toBe(0);
    expect(taskEarnedPoints(task({ status: "done" }))).toBe(8);
  });

  it("caps the day score at 20 while keeping the raw done total", () => {
    const tasks = [
      task({ points: 8 }),
      task({ points: 8 }),
      task({ points: 6 }),
    ];
    expect(donePoints(tasks)).toBe(22);
    expect(dayScore(tasks)).toBe(20);
    expect(dayScore([task({ points: 8 }), task({ points: 4 })])).toBe(12);
  });

  it("counts all planned points and flags over-planning", () => {
    const tasks = [
      task({ points: 8, status: "not_started" }),
      task({ points: 8 }),
      task({ points: 6 }),
    ];
    expect(plannedPoints(tasks)).toBe(22);
    expect(isOverPlanned(tasks)).toBe(true);
    expect(isOverPlanned([task({ points: 8 }), task({ points: 4 })])).toBe(
      false,
    );
  });

  it("breaks raw done points down by pillar against daily targets", () => {
    const breakdown = pillarBreakdown(
      [
        task({ pillar: "career", points: 8 }),
        task({ pillar: "career", points: 6 }),
        task({ pillar: "fitness", points: 4, status: "not_started" }),
        task({ pillar: "intelligence", points: 4 }),
      ],
      createDefaultPillars(),
    );
    expect(breakdown).toEqual([
      { key: "career", label: "Career", earned: 14, target: 12 },
      { key: "fitness", label: "Fitness", earned: 0, target: 4 },
      { key: "intelligence", label: "Intelligence", earned: 4, target: 4 },
    ]);
  });
});

describe("weeks", () => {
  it("counts only Monday to Saturday as scoring days", () => {
    expect(
      scoredDayCount([
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06",
      ]),
    ).toBe(6);
  });

  it("sums six days up to 120", () => {
    expect(weekScore([20, 20, 20, 20, 20, 20])).toBe(120);
    expect(weekScore([20, 20, 20, 20, 20, 20, 20])).toBe(120);
    expect(weekScore([8, 4, 0, 20, 12, 6])).toBe(50);
  });

  it("reports a rounded percentage and the 61-point win line", () => {
    expect(weekPercentage(0)).toBe(0);
    expect(weekPercentage(60)).toBe(50);
    expect(weekPercentage(61)).toBe(50.8);
    expect(weekPercentage(120)).toBe(100);
    expect(isWin(60)).toBe(false);
    expect(isWin(61)).toBe(true);
  });
});

describe("time blocks", () => {
  const blocks = [
    { startTime: "07:00", until: "09:30" },
    { startTime: "11:00", until: "12:30" },
  ];

  it("adds valid block lengths", () => {
    expect(timeBlockedMinutes(blocks)).toBe(240);
    expect(timeBlockedHours(blocks)).toBe(4);
  });

  it("ignores missing and backwards blocks", () => {
    expect(
      timeBlockedMinutes([
        { startTime: "10:00", until: "09:00" },
        { startTime: "10:00", until: "10:00" },
        { startTime: "10:00" },
        { until: "11:00" },
        { startTime: "bad", until: "11:00" },
      ]),
    ).toBe(0);
    expect(isInvalidTimeBlock({ startTime: "10:00", until: "09:00" })).toBe(
      true,
    );
    expect(isInvalidTimeBlock({ startTime: "09:00", until: "10:00" })).toBe(
      false,
    );
    expect(isInvalidTimeBlock({ startTime: "09:00" })).toBe(false);
  });

  it("warns about overlapping blocks but not touching ones", () => {
    expect(
      overlappingBlockCount([
        { startTime: "07:00", until: "09:00" },
        { startTime: "08:00", until: "10:00" },
      ]),
    ).toBe(1);
    expect(
      overlappingBlockCount([
        { startTime: "07:00", until: "09:00" },
        { startTime: "09:00", until: "10:00" },
      ]),
    ).toBe(0);
    expect(
      hasOverlappingBlocks([
        { startTime: "07:00", until: "09:00" },
        { startTime: "08:30", until: "09:30" },
        { startTime: "09:15", until: "10:00" },
      ]),
    ).toBe(true);
  });

  it("never reports negative unassigned time", () => {
    expect(unassignedHours(8, blocks)).toBe(4);
    expect(unassignedHours(3, blocks)).toBe(0);
  });
});

describe("deadlines", () => {
  it("derives priority from importance, urgency and completion", () => {
    expect(derivePriority("High", "High", false)).toBe("Critical");
    expect(derivePriority("High", "Low", false)).toBe("High");
    expect(derivePriority("Low", "High", false)).toBe("High");
    expect(derivePriority("Medium", "Low", false)).toBe("Medium");
    expect(derivePriority("High", "High", true)).toBe("Done");
  });

  it("describes the countdown tone", () => {
    expect(deadlineCountdown("2026-12-05", "2026-12-08", false)).toEqual({
      label: "3 days overdue",
      tone: "danger",
    });
    expect(deadlineCountdown("2026-12-07", "2026-12-08", false)).toEqual({
      label: "1 day overdue",
      tone: "danger",
    });
    expect(deadlineCountdown("2026-12-08", "2026-12-08", false)).toEqual({
      label: "Due today",
      tone: "danger",
    });
    expect(deadlineCountdown("2026-12-11", "2026-12-08", false)).toEqual({
      label: "3 days left",
      tone: "warning",
    });
    expect(deadlineCountdown("2026-12-12", "2026-12-08", false)).toEqual({
      label: "4 days left",
      tone: "neutral",
    });
    expect(deadlineCountdown("2026-12-08", "2026-12-08", true)).toEqual({
      label: "Completed",
      tone: "done",
    });
  });
});

describe("focus time", () => {
  it("shows total focused minutes for the day", () => {
    expect(totalFocusMinutes([{ elapsedSeconds: 1500 }, { elapsedSeconds: 90 }])).toBe(26);
    expect(totalFocusMinutes([{}, { elapsedSeconds: null }])).toBe(0);
  });
});
