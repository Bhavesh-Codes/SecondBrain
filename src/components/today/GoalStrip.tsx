import { useEffect, useId, useState, type FormEvent } from "react";
import { CalendarClock, Flame, Pencil, Target } from "lucide-react";
import type { TodayGoal } from "../../lib/viewTypes";
import {
  addDays,
  endOfDayInstant,
  formatDateMedium,
  isDateString,
  primaryGoalCountdown,
} from "../../lib/dates";

interface GoalDraft {
  title: string;
  deadline: string;
  objective?: string;
  mustDo?: string;
}

interface GoalStripProps {
  goal: TodayGoal;
  today: string;
  timezone: string;
  now: Date;
  readOnly: boolean;
  onSave: (draft: GoalDraft) => Promise<unknown>;
}

export function GoalStrip({
  goal,
  today,
  timezone,
  now,
  readOnly,
  onSave,
}: GoalStripProps) {
  const [editing, setEditing] = useState(false);
  const [liveNow, setLiveNow] = useState(() => now);

  useEffect(() => {
    setLiveNow(now);
  }, [now]);

  useEffect(() => {
    if (goal === null || editing) {
      return;
    }
    const tick = () => setLiveNow(new Date());
    const interval = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [goal, editing]);

  if (goal === null && !editing) {
    return (
      <section className="rounded-xl border border-dashed border-line bg-card px-5 py-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent dark:bg-accent/10">
            <Target size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Primary goal</h2>
            <p className="mt-0.5 text-sm text-muted">
              Name the one outcome this season is for.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={readOnly}
            className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Set the goal
          </button>
        </div>
      </section>
    );
  }

  if (editing) {
    return (
      <GoalForm
        initial={
          goal === null
            ? { title: "", deadline: addDays(today, 30) }
            : {
                title: goal.title,
                deadline: goal.deadline,
                objective: goal.objective,
                mustDo: goal.mustDo,
              }
        }
        onCancel={() => setEditing(false)}
        onSave={async (draft) => {
          await onSave(draft);
          setEditing(false);
        }}
      />
    );
  }

  if (goal === null) {
    return null;
  }

  const countdown = primaryGoalCountdown(goal.deadline, timezone, liveNow);
  const remainingMs = Math.max(
    0,
    endOfDayInstant(goal.deadline, timezone).getTime() - liveNow.getTime(),
  );
  const seconds = Math.floor((remainingMs % 60_000) / 1000);

  const urgency = countdown.passed
    ? {
        badge: "Deadline passed",
        badgeClass: "bg-accent/15 text-accent",
        tileClass: "bg-sidebar border-line",
        valueClass: "text-ink",
      }
    : countdown.days <= 3
      ? {
          badge: countdown.days === 0 ? "Due today" : "Final stretch",
          badgeClass: "bg-accent/15 text-accent",
          tileClass: "bg-accent-soft/70 border-accent/25 dark:bg-accent/10",
          valueClass: "text-accent",
        }
      : countdown.days <= 14
        ? {
            badge: "Closing in",
            badgeClass:
              "bg-amber-500/15 text-amber-700 dark:text-amber-300",
            tileClass: "bg-amber-500/[0.08] border-amber-500/20",
            valueClass: "text-ink",
          }
        : {
            badge: "On the clock",
            badgeClass: "bg-sidebar text-muted",
            tileClass: "bg-sidebar border-line",
            valueClass: "text-ink",
          };

  const pad2 = (value: number) => String(value).padStart(2, "0");

  return (
    <section className="rounded-xl border border-line border-l-4 border-l-accent bg-card px-5 py-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent dark:bg-accent/10">
          <Target size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
              Primary goal
            </p>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${urgency.badgeClass}`}
            >
              {!countdown.passed && countdown.days <= 3 && (
                <Flame size={10} aria-hidden="true" />
              )}
              {urgency.badge}
            </span>
          </div>
          <h2 className="mt-0.5 truncate text-base font-semibold">
            {goal.title}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
            <CalendarClock size={13} aria-hidden="true" />
            Deadline · {formatDateMedium(goal.deadline)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          disabled={readOnly}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="Edit primary goal"
          title="Edit primary goal"
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
      </div>

      {countdown.passed ? (
        <div className="mt-3 rounded-lg border border-accent/25 bg-accent-soft/60 px-3 py-2.5 text-center dark:bg-accent/10">
          <p className="text-sm font-semibold text-accent">
            Deadline passed — review or set your next target
          </p>
        </div>
      ) : (
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {[
            {
              value: String(countdown.days),
              label: countdown.days === 1 ? "day" : "days",
            },
            {
              value: pad2(countdown.hours),
              label: countdown.hours === 1 ? "hr" : "hrs",
            },
            {
              value: pad2(countdown.minutes),
              label: countdown.minutes === 1 ? "min" : "mins",
            },
            {
              value: pad2(seconds),
              label: "sec",
            },
          ].map((part) => (
            <div
              key={part.label}
              className={`rounded-lg border px-2 py-2.5 text-center ${urgency.tileClass}`}
            >
              <p
                className={`text-xl font-bold tracking-tight tabular-nums sm:text-2xl ${urgency.valueClass}`}
              >
                {part.value}
              </p>
              <p className="mt-0.5 text-[10px] font-medium tracking-wider text-muted uppercase">
                {part.label}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function GoalForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: GoalDraft;
  onCancel: () => void;
  onSave: (draft: GoalDraft) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial.title);
  const [deadline, setDeadline] = useState(initial.deadline);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const titleId = useId();
  const deadlineId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (title.trim().length === 0) {
      setError("Give the goal a title.");
      return;
    }
    if (!isDateString(deadline)) {
      setError("Choose a deadline.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        deadline,
        objective: initial.objective,
        mustDo: initial.mustDo,
      });
    } catch {
      setError("Could not save the goal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-line bg-card p-5"
    >
      <h2 className="text-sm font-semibold">Primary goal</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_11rem]">
        <div className="space-y-1.5">
          <label htmlFor={titleId} className="block text-xs font-medium text-muted">
            Outcome
          </label>
          <input
            id={titleId}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            placeholder="What are you finishing?"
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor={deadlineId}
            className="block text-xs font-medium text-muted"
          >
            Hard deadline
          </label>
          <input
            id={deadlineId}
            type="date"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-xs text-accent">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          Save goal
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-hover hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
