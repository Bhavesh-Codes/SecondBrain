/**
 * Calendar helpers. Every date is a `YYYY-MM-DD` string in the user's saved
 * timezone. Calendar arithmetic uses UTC internally as a pure civil calendar,
 * never the host's local clock, so DST and the machine's timezone cannot shift
 * a date across midnight.
 */
import { DAY_MS, MONTH_LABELS, WEEKDAY_LABELS } from "./config";

export type DateString = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface ZonedParts extends DateParts {
  hour: number;
  minute: number;
  second: number;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

function utcDate(parts: DateParts): Date {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export function isDateString(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = utcDate({ year, month, day });
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseDateString(value: DateString): DateParts {
  if (!isDateString(value)) {
    throw new Error(`Invalid date string: ${value}`);
  }
  const match = DATE_PATTERN.exec(value) as RegExpExecArray;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function toDateString(year: number, month: number, day: number): DateString {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function addDays(date: DateString, days: number): DateString {
  const parts = parseDateString(date);
  const shifted = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + days),
  );
  return toDateString(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
  );
}

/** Whole calendar days from `from` to `to` (negative when in the past). */
export function differenceInDays(from: DateString, to: DateString): number {
  return Math.round(
    (utcDate(parseDateString(to)).getTime() -
      utcDate(parseDateString(from)).getTime()) /
      DAY_MS,
  );
}

/** 0 = Sunday … 6 = Saturday, matching `Date#getDay`. */
export function dayOfWeek(date: DateString): number {
  return utcDate(parseDateString(date)).getUTCDay();
}

/** 0 = Monday … 6 = Sunday, the order used by the app. */
export function weekdayIndex(date: DateString): number {
  return (dayOfWeek(date) + 6) % 7;
}

export function isSunday(date: DateString): boolean {
  return dayOfWeek(date) === 0;
}

/** The Monday that starts the week containing `date`. */
export function weekStart(date: DateString): DateString {
  return addDays(date, -weekdayIndex(date));
}

/** Monday through Sunday, seven date strings. */
export function weekDates(weekStartDate: DateString): DateString[] {
  const start = weekStart(weekStartDate);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/**
 * The next day that can score points. Saturdays and Sundays both point at
 * Monday, because Sunday is a review day.
 */
export function nextScoringDay(date: DateString): DateString {
  let next = addDays(date, 1);
  while (isSunday(next)) {
    next = addDays(next, 1);
  }
  return next;
}

/** The Monday after the week containing `date`. */
export function nextWeekStart(date: DateString): DateString {
  return addDays(weekStart(date), 7);
}

function formatPart(value: number | undefined): number {
  return value === undefined ? 0 : Number(value);
}

/** Wall-clock parts for an instant in a timezone. */
export function zonedParts(
  instant: Date = new Date(),
  timeZone?: string,
): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const values: Record<string, string> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }
  return {
    year: formatPart(Number(values.year)),
    month: formatPart(Number(values.month)),
    day: formatPart(Number(values.day)),
    hour: formatPart(Number(values.hour)) % 24,
    minute: formatPart(Number(values.minute)),
    second: formatPart(Number(values.second)),
  };
}

/** Today's date string in the user's timezone. */
export function todayInTimeZone(
  timeZone: string,
  now: Date = new Date(),
): DateString {
  const parts = zonedParts(now, timeZone);
  return toDateString(parts.year, parts.month, parts.day);
}

/** Current clock time as `HH:MM` in the user's timezone. */
export function timeInTimeZone(
  timeZone: string,
  now: Date = new Date(),
): string {
  const parts = zonedParts(now, timeZone);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

/**
 * The UTC instant for a wall-clock time on a date in a timezone. Runs the
 * offset calculation twice so DST transitions resolve correctly.
 */
export function zonedTimeToInstant(
  date: DateString,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const { year, month, day } = parseDateString(date);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = wallClockAsUtc;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = zonedParts(new Date(guess), timeZone);
    const offset =
      Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
      ) - guess;
    // Solve `instant + offset = wall clock`, not `instant -= offset`.
    guess = wallClockAsUtc - offset;
  }
  return new Date(guess);
}

/** The last second of a deadline day in the user's timezone. */
export function endOfDayInstant(
  date: DateString,
  timeZone: string,
): Date {
  return zonedTimeToInstant(date, 23, 59, 59, timeZone);
}

export interface GoalCountdown {
  passed: boolean;
  days: number;
  hours: number;
  minutes: number;
}

/** Days, hours and minutes until 23:59:59 on the deadline date. */
export function primaryGoalCountdown(
  deadline: DateString,
  timeZone: string,
  now: Date = new Date(),
): GoalCountdown {
  const remaining = endOfDayInstant(deadline, timeZone).getTime() - now.getTime();
  if (remaining <= 0) {
    return { passed: true, days: 0, hours: 0, minutes: 0 };
  }
  return {
    passed: false,
    days: Math.floor(remaining / DAY_MS),
    hours: Math.floor((remaining % DAY_MS) / 3_600_000),
    minutes: Math.floor((remaining % 3_600_000) / 60_000),
  };
}

/** e.g. "Mon 30 Nov". */
export function formatDateShort(date: DateString): string {
  const parts = parseDateString(date);
  return `${WEEKDAY_LABELS[weekdayIndex(date)]} ${parts.day} ${MONTH_LABELS[parts.month - 1]}`;
}

/** e.g. "30 Nov 2026". */
export function formatDateMedium(date: DateString): string {
  const parts = parseDateString(date);
  return `${parts.day} ${MONTH_LABELS[parts.month - 1]} ${parts.year}`;
}

/** e.g. "Mon 30 Nov – Sun 6 Dec". */
export function formatWeekRange(weekStartDate: DateString): string {
  return `${formatDateShort(weekStartDate)} – ${formatDateShort(addDays(weekStartDate, 6))}`;
}

/** Minutes since midnight for an `HH:MM` string, or null when invalid. */
export function parseTimeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return hour * 60 + minute;
}

/** "14:30" → "2:30 PM", "00:05" → "12:05 AM". Returns input if invalid. */
export function formatTime12h(value: string): string {
  const total = parseTimeToMinutes(value);
  if (total === null) {
    return value;
  }
  const hour24 = Math.floor(total / 60);
  const minute = total % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${pad(minute)} ${period}`;
}

/** Format 0, 1, or 2 `HH:MM` times in 12-hour clock format. */
export function formatTimeRange12h(
  startTime?: string | null,
  until?: string | null,
): string | null {
  if (startTime && until) {
    return `${formatTime12h(startTime)} – ${formatTime12h(until)}`;
  }
  if (startTime) {
    return `Starts ${formatTime12h(startTime)}`;
  }
  if (until) {
    return `Until ${formatTime12h(until)}`;
  }
  return null;
}

/** "90" → "1h 30m", "60" → "1h", "45" → "45m". */
export function formatDurationMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest}m`;
  }
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/** The browser's current timezone, with a safe fallback. */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
