import { describe, expect, it } from "vitest";
import {
  addDays,
  dayOfWeek,
  differenceInDays,
  endOfDayInstant,
  formatDateMedium,
  formatDateShort,
  formatDurationMinutes,
  formatTime12h,
  formatTimeRange12h,
  formatWeekRange,
  isDateString,
  isSunday,
  isValidTimeZone,
  nextScoringDay,
  nextWeekStart,
  parseTimeToMinutes,
  primaryGoalCountdown,
  timeInTimeZone,
  todayInTimeZone,
  weekDates,
  weekStart,
  weekdayIndex,
  zonedTimeToInstant,
} from "./dates";

describe("date strings", () => {
  it("accepts real calendar dates and rejects impossible ones", () => {
    expect(isDateString("2026-12-01")).toBe(true);
    expect(isDateString("2024-02-29")).toBe(true);
    expect(isDateString("2026-02-29")).toBe(false);
    expect(isDateString("2026-13-01")).toBe(false);
    expect(isDateString("2026-1-1")).toBe(false);
    expect(isDateString("not-a-date")).toBe(false);
  });

  it("adds days across month, year and leap boundaries", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
  });

  it("measures whole days between dates", () => {
    expect(differenceInDays("2026-11-30", "2026-12-02")).toBe(2);
    expect(differenceInDays("2026-12-02", "2026-11-30")).toBe(-2);
    expect(differenceInDays("2026-12-02", "2026-12-02")).toBe(0);
  });
});

describe("weeks and scoring days", () => {
  it("uses Monday as the start of the week", () => {
    expect(dayOfWeek("2026-12-01")).toBe(2); // Tuesday
    expect(weekdayIndex("2026-11-30")).toBe(0); // Monday
    expect(weekdayIndex("2026-12-06")).toBe(6); // Sunday
    expect(weekStart("2026-12-01")).toBe("2026-11-30");
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
    expect(weekDates("2026-12-01")).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("treats Sunday as the non-scoring day", () => {
    expect(isSunday("2026-12-06")).toBe(true);
    expect(isSunday("2026-12-05")).toBe(false);
  });

  it("points the nightly lock at the next scoring day", () => {
    expect(nextScoringDay("2026-12-03")).toBe("2026-12-04"); // Thursday -> Friday
    expect(nextScoringDay("2026-12-04")).toBe("2026-12-05"); // Friday -> Saturday
    expect(nextScoringDay("2026-12-05")).toBe("2026-12-07"); // Saturday -> Monday
    expect(nextScoringDay("2026-12-06")).toBe("2026-12-07"); // Sunday -> Monday
  });

  it("finds the next Monday", () => {
    expect(nextWeekStart("2026-12-01")).toBe("2026-12-07");
    expect(nextWeekStart("2026-12-06")).toBe("2026-12-07");
  });
});

describe("timezones", () => {
  it("resolves today and the clock in a saved timezone, not the host", () => {
    // 20:00 UTC is already the next calendar day in India.
    const instant = new Date("2026-11-30T20:00:00.000Z");
    expect(todayInTimeZone("Asia/Kolkata", instant)).toBe("2026-12-01");
    expect(timeInTimeZone("Asia/Kolkata", instant)).toBe("01:30");
    expect(todayInTimeZone("UTC", instant)).toBe("2026-11-30");
    expect(todayInTimeZone("America/Los_Angeles", instant)).toBe("2026-11-30");
  });

  it("builds instants from wall-clock time", () => {
    expect(
      zonedTimeToInstant("2026-12-01", 23, 59, 59, "Asia/Kolkata").toISOString(),
    ).toBe("2026-12-01T18:29:59.000Z");
    expect(
      zonedTimeToInstant("2026-01-15", 9, 0, 0, "America/New_York").toISOString(),
    ).toBe("2026-01-15T14:00:00.000Z");
    // After the DST change the same wall clock is one hour earlier in UTC.
    expect(
      zonedTimeToInstant("2026-11-01", 9, 0, 0, "America/New_York").toISOString(),
    ).toBe("2026-11-01T14:00:00.000Z");
    expect(endOfDayInstant("2026-12-01", "UTC").toISOString()).toBe(
      "2026-12-01T23:59:59.000Z",
    );
  });

  it("validates timezone names", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});

describe("primary goal countdown", () => {
  it("counts days, hours and minutes to the end of the deadline day", () => {
    const countdown = primaryGoalCountdown(
      "2026-12-10",
      "UTC",
      new Date("2026-12-08T00:00:00.000Z"),
    );
    expect(countdown).toEqual({
      passed: false,
      days: 2,
      hours: 23,
      minutes: 59,
    });
  });

  it("reports a passed deadline instead of zeros", () => {
    expect(
      primaryGoalCountdown(
        "2026-12-10",
        "UTC",
        new Date("2026-12-11T00:00:00.000Z"),
      ),
    ).toEqual({ passed: true, days: 0, hours: 0, minutes: 0 });
  });
});

describe("display helpers", () => {
  it("formats dates without relying on the host locale", () => {
    expect(formatDateShort("2026-12-01")).toBe("Tue 1 Dec");
    expect(formatDateMedium("2026-12-01")).toBe("1 Dec 2026");
    expect(formatWeekRange("2026-11-30")).toBe("Mon 30 Nov – Sun 6 Dec");
  });

  it("parses and formats times", () => {
    expect(parseTimeToMinutes("00:00")).toBe(0);
    expect(parseTimeToMinutes("23:59")).toBe(1439);
    expect(parseTimeToMinutes("24:00")).toBeNull();
    expect(parseTimeToMinutes("9:00")).toBeNull();
    expect(parseTimeToMinutes("noon")).toBeNull();
    expect(formatDurationMinutes(90)).toBe("1h 30m");
    expect(formatDurationMinutes(60)).toBe("1h");
    expect(formatDurationMinutes(45)).toBe("45m");
    expect(formatDurationMinutes(0)).toBe("0m");
    expect(formatTime12h("00:00")).toBe("12:00 AM");
    expect(formatTime12h("06:05")).toBe("6:05 AM");
    expect(formatTime12h("12:00")).toBe("12:00 PM");
    expect(formatTime12h("14:30")).toBe("2:30 PM");
    expect(formatTimeRange12h("07:00", "09:30")).toBe("7:00 AM – 9:30 AM");
    expect(formatTimeRange12h("07:00", undefined)).toBe("Starts 7:00 AM");
    expect(formatTimeRange12h(undefined, "17:00")).toBe("Until 5:00 PM");
    expect(formatTimeRange12h(undefined, undefined)).toBeNull();
  });
});
