import { useEffect, useId, useRef, useState } from "react";
import { AlarmClock, Check, LoaderCircle } from "lucide-react";
import { formatDateShort, parseTimeToMinutes, timeInTimeZone } from "../../lib/dates";
import type { TodayLock } from "../../lib/viewTypes";

interface SaveInput {
  targetDate: string;
  title: string;
  startTime: string;
  alarmSet: boolean;
}

export function NightlyClose({
  targetDate,
  lock,
  readOnly,
  now,
  timezone,
  onSave,
  onClear,
}: {
  targetDate: string;
  lock: TodayLock;
  readOnly: boolean;
  now: Date;
  timezone: string;
  onSave: (input: SaveInput) => Promise<unknown>;
  onClear: () => Promise<unknown>;
}) {
  const [title, setTitle] = useState(lock?.title ?? "");
  const [startTime, setStartTime] = useState(lock?.startTime ?? "");
  const [alarmSet, setAlarmSet] = useState(lock?.alarmSet ?? false);
  const [saved, setSaved] = useState(lock !== null);
  const hydrated = useRef(false);
  const savedSnapshot = useRef("");
  const titleId = useId();
  const timeId = useId();

  useEffect(() => {
    const nextTitle = lock?.title ?? "";
    const nextStart = lock?.startTime ?? "";
    const nextAlarm = lock?.alarmSet ?? false;
    setTitle(nextTitle);
    setStartTime(nextStart);
    setAlarmSet(nextAlarm);
    setSaved(lock !== null);
    savedSnapshot.current = JSON.stringify({
      title: nextTitle,
      startTime: nextStart,
      alarmSet: nextAlarm,
    });
    hydrated.current = true;
    // Re-hydrate when the target day changes or a saved lock first appears.
  }, [targetDate, lock?._id]);

  const complete =
    title.trim().length > 0 && parseTimeToMinutes(startTime) !== null;
  const late = timeInTimeZone(timezone, now) >= "20:00";

  useEffect(() => {
    if (!hydrated.current || readOnly) {
      return;
    }
    const snapshot = JSON.stringify({ title, startTime, alarmSet });
    if (snapshot === savedSnapshot.current) {
      return;
    }
    setSaved(false);
    const handle = window.setTimeout(() => {
      void (async () => {
        try {
          if (title.trim().length === 0) {
            await onClear();
          } else if (parseTimeToMinutes(startTime) !== null) {
            await onSave({ targetDate, title: title.trim(), startTime, alarmSet });
          } else {
            return;
          }
          savedSnapshot.current = snapshot;
          setSaved(true);
        } catch {
          // Leave the draft in place; the next edit retries the save.
        }
      })();
    }, 700);
    return () => window.clearTimeout(handle);
  }, [alarmSet, onClear, onSave, readOnly, startTime, targetDate, title]);

  return (
    <section
      className={`rounded-xl border bg-card p-5 ${
        late && !complete
          ? "border-amber-500/60 ring-2 ring-amber-400/30"
          : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <AlarmClock size={16} aria-hidden="true" />
            Nightly close
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Tomorrow’s number one · {formatDateShort(targetDate)}
          </p>
        </div>
        {complete ? (
          saved ? (
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              <Check size={12} aria-hidden="true" />
              Saved
            </span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-sidebar px-2.5 py-1 text-[11px] text-muted">
              <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
              Saving
            </span>
          )
        ) : (
          <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
            Incomplete
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_9.5rem]">
        <div className="space-y-1.5">
          <label htmlFor={titleId} className="block text-xs font-medium text-muted">
            One task that matters
          </label>
          <input
            id={titleId}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={readOnly}
            maxLength={200}
            placeholder="What must get done first?"
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={timeId} className="block text-xs font-medium text-muted">
            Exact start
          </label>
          <input
            id={timeId}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            disabled={readOnly}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <label className="mt-3 flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={alarmSet}
          onChange={(event) => setAlarmSet(event.target.checked)}
          disabled={readOnly}
          className="size-4 accent-[var(--color-accent)]"
        />
        Alarm clock set
      </label>

      {!complete && (
        <p className="mt-1 text-xs text-muted">
          Required: a task and an exact start time. It is pinned on Today when
          the day arrives.
        </p>
      )}
    </section>
  );
}
