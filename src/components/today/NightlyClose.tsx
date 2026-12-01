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
      className={`rounded-xl border p-5 ${
        late && !complete
          ? "border-amber-500/50 bg-pastel-amber"
          : "border-line bg-card"
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
            <AlarmClock size={17} aria-hidden="true" />
            Nightly close
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Tomorrow’s number one · {formatDateShort(targetDate)}
          </p>
        </div>
        {complete ? (
          saved ? (
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-700 dark:text-emerald-400">
              <Check size={13} aria-hidden="true" />
              Saved
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[13px] text-muted">
              <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
              Saving
            </span>
          )
        ) : (
          <span className="text-[13px] font-semibold text-amber-700 dark:text-amber-400">
            Incomplete
          </span>
        )}
      </div>

      <div className="mt-4 space-y-3">
        <div className="space-y-1.5">
          <label htmlFor={titleId} className="block text-[13px] font-medium text-muted">
            One task that matters
          </label>
          <input
            id={titleId}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={readOnly}
            maxLength={200}
            placeholder="What must get done first?"
            className="h-10 w-full rounded-md border border-line bg-card px-3 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={timeId} className="block text-[13px] font-medium text-muted">
            Exact start
          </label>
          <input
            id={timeId}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            disabled={readOnly}
            className="h-10 w-full rounded-md border border-line bg-card px-3 text-[15px] tabular-nums focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-[13px] font-medium text-ink">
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
        <p className="mt-1.5 text-[13px] text-muted">
          Required: a task and an exact start time. Pinned on Today when the day arrives.
        </p>
      )}
    </section>
  );
}
