import { useEffect, useRef, useState } from "react";
import { CalendarClock, Check, LoaderCircle, Target, TriangleAlert } from "lucide-react";
import {
  addDays,
  endOfDayInstant,
  formatDateMedium,
  isDateString,
  primaryGoalCountdown,
} from "../../lib/dates";
import type { TodayGoal } from "../../lib/viewTypes";

export interface GoalDraft {
  title: string;
  deadline: string;
  objective: string;
  mustDo: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function PrimaryGoalCard({
  goal,
  today,
  timezone,
  now,
  readOnly,
  onSave,
}: {
  goal: TodayGoal;
  today: string;
  timezone: string;
  now: Date;
  readOnly: boolean;
  onSave: (draft: GoalDraft) => Promise<unknown>;
}) {
  const initial = useRef<GoalDraft>(goalToDraft(goal, today)).current;
  const [draft, setDraft] = useState<GoalDraft>(initial);
  const [saved, setSaved] = useState<GoalDraft>(initial);
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const trimmed: GoalDraft = {
    title: draft.title.trim(),
    deadline: draft.deadline,
    objective: draft.objective.trim(),
    mustDo: draft.mustDo.trim(),
  };
  const dirty =
    trimmed.title !== saved.title ||
    trimmed.deadline !== saved.deadline ||
    trimmed.objective !== saved.objective ||
    trimmed.mustDo !== saved.mustDo;
  const valid = trimmed.title.length > 0 && isDateString(trimmed.deadline);

  useEffect(() => {
    if (!dirty || !valid || readOnly) {
      return;
    }
    const handle = window.setTimeout(() => {
      void (async () => {
        setState("saving");
        setError(null);
        try {
          await onSaveRef.current(trimmed);
          setSaved(trimmed);
          setState("saved");
        } catch (caught) {
          setState("error");
          setError(
            caught instanceof Error ? caught.message : "Could not save the goal.",
          );
        }
      })();
    }, 700);
    return () => window.clearTimeout(handle);
    // `trimmed` is derived from `draft`; the debounce restarts on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, dirty, valid, readOnly]);

  const countdown = primaryGoalCountdown(trimmed.deadline, timezone, now);
  const remainingMs = isDateString(trimmed.deadline)
    ? Math.max(
        0,
        endOfDayInstant(trimmed.deadline, timezone).getTime() - now.getTime(),
      )
    : 0;
  const pulse = countdown.passed
    ? "text-accent"
    : countdown.days <= 3
      ? "text-accent"
      : countdown.days <= 14
        ? "text-amber-700 dark:text-amber-300"
        : "text-ink";

  return (
    <section className="rounded-xl border border-line border-l-4 border-l-accent bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent dark:bg-accent/10">
            <Target size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Primary goal</h2>
            <p className="mt-0.5 text-xs text-muted">
              The one outcome this season is for. It saves as you type.
            </p>
          </div>
        </div>
        <SaveIndicator state={state} readOnly={readOnly} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_11rem]">
        <Field id="goal-title" label="Outcome">
          <input
            id="goal-title"
            value={draft.title}
            maxLength={200}
            disabled={readOnly}
            onChange={(event) =>
              setDraft((current) => ({ ...current, title: event.target.value }))
            }
            placeholder="What are you finishing?"
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </Field>
        <Field id="goal-deadline" label="Hard deadline">
          <input
            id="goal-deadline"
            type="date"
            value={draft.deadline}
            disabled={readOnly}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                deadline: event.target.value,
              }))
            }
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </Field>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field id="goal-objective" label="Objective">
          <textarea
            id="goal-objective"
            value={draft.objective}
            rows={3}
            maxLength={2000}
            disabled={readOnly}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                objective: event.target.value,
              }))
            }
            placeholder="What does done look like, in plain terms?"
            className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </Field>
        <Field id="goal-must-do" label="Must-do rule">
          <textarea
            id="goal-must-do"
            value={draft.mustDo}
            rows={3}
            maxLength={500}
            disabled={readOnly}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                mustDo: event.target.value,
              }))
            }
            placeholder="The one rule that protects this goal."
            className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </Field>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3.5">
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <CalendarClock size={13} aria-hidden="true" />
          {isDateString(trimmed.deadline)
            ? `Deadline · ${formatDateMedium(trimmed.deadline)}`
            : "Choose a deadline"}
        </p>
        {isDateString(trimmed.deadline) && !countdown.passed && (
          <p className={`text-xs font-semibold tabular-nums ${pulse}`}>
            {countdown.days}d {pad2(countdown.hours)}h {pad2(countdown.minutes)}m{" "}
            {pad2(Math.floor((remainingMs % 60_000) / 1000))}s left
          </p>
        )}
        {countdown.passed && (
          <p className="rounded-full bg-accent/12 px-2.5 py-1 text-[11px] font-semibold text-accent">
            Deadline passed — set the next target
          </p>
        )}
        {!valid && dirty && (
          <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <TriangleAlert size={13} aria-hidden="true" />
            Add an outcome and a deadline to save.
          </p>
        )}
        {error !== null && (
          <p role="alert" className="text-xs text-accent">
            {error}
          </p>
        )}
        {goal === null && (
          <p className="text-xs text-muted">
            This also fills the goal strip on Today.
          </p>
        )}
      </div>
    </section>
  );
}

function goalToDraft(goal: TodayGoal, today: string): GoalDraft {
  if (goal === null) {
    return { title: "", deadline: addDays(today, 30), objective: "", mustDo: "" };
  }
  return {
    title: goal.title,
    deadline: goal.deadline,
    objective: goal.objective ?? "",
    mustDo: goal.mustDo ?? "",
  };
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function SaveIndicator({
  state,
  readOnly,
}: {
  state: SaveState;
  readOnly: boolean;
}) {
  if (readOnly) {
    return (
      <span className="text-[11px] font-medium text-muted">Read-only offline</span>
    );
  }
  if (state === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
        <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
        Saving
      </span>
    );
  }
  if (state === "saved") {
    return (
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
        <Check size={12} aria-hidden="true" />
        Saved
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-accent">
        <TriangleAlert size={12} aria-hidden="true" />
        Not saved
      </span>
    );
  }
  return null;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}
