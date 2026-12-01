import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  LoaderCircle,
  Pencil,
  Target,
  TriangleAlert,
  X,
} from "lucide-react";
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
  const [editing, setEditing] = useState(goal === null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [liveNow, setLiveNow] = useState(() => now);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  useEffect(() => {
    setLiveNow(now);
  }, [now]);

  useEffect(() => {
    if (!isDateString(draft.deadline)) {
      return;
    }
    const tick = () => setLiveNow(new Date());
    const interval = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [draft.deadline]);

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

  const countdown = primaryGoalCountdown(trimmed.deadline, timezone, liveNow);
  const remainingMs = isDateString(trimmed.deadline)
    ? Math.max(
        0,
        endOfDayInstant(trimmed.deadline, timezone).getTime() - liveNow.getTime(),
      )
    : 0;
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
            badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
            tileClass: "bg-amber-500/[0.08] border-amber-500/20",
            valueClass: "text-ink",
          }
        : {
            badge: "On the clock",
            badgeClass: "bg-sidebar text-muted",
            tileClass: "bg-sidebar border-line",
            valueClass: "text-ink",
          };

  const hasDetails = Boolean(trimmed.objective || trimmed.mustDo);

  return (
    <section className="rounded-xl border border-line bg-card p-6">
      {/* Header: Hero goal title + compact Edit/Done button */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-pastel-coral text-accent">
            <Target size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            {!editing && (
              <>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {trimmed.title || "Set your primary goal"}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarClock size={14} aria-hidden="true" />
                    {isDateString(trimmed.deadline)
                      ? `Deadline · ${formatDateMedium(trimmed.deadline)}`
                      : "No deadline set"}
                  </span>
                  {isDateString(trimmed.deadline) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-ink">
                        {!countdown.passed && countdown.days <= 3 && (
                          <Flame size={12} className="text-accent" aria-hidden="true" />
                        )}
                        {urgency.badge}
                      </span>
                    </>
                  )}
                  <SaveIndicator state={state} readOnly={readOnly} />
                </div>
              </>
            )}
            {editing && (
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-semibold tracking-tight text-ink">
                  Edit primary goal
                </h2>
                <SaveIndicator state={state} readOnly={readOnly} />
              </div>
            )}
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            aria-label={editing ? "Close editor" : "Edit primary goal"}
            title={editing ? "Done" : "Edit"}
            className={`grid size-8 shrink-0 place-items-center rounded-lg border transition-colors ${
              editing
                ? "border-accent/30 bg-accent-soft text-accent"
                : "border-line bg-surface text-muted hover:bg-hover hover:text-ink"
            }`}
          >
            {editing ? (
              <X size={15} aria-hidden="true" />
            ) : (
              <Pencil size={14} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Edit mode */}
      {editing && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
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
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm font-medium focus:border-accent focus:outline-none disabled:opacity-60"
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

          <div className="grid gap-3 sm:grid-cols-2">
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
        </div>
      )}

      {/* Live 4-tile countdown */}
      {isDateString(trimmed.deadline) && !countdown.passed && (
        <div className="mt-4 grid grid-cols-4 gap-2">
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
              className={`rounded-xl border px-2 py-2.5 text-center ${urgency.tileClass}`}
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

      {countdown.passed && (
        <div className="mt-4 rounded-xl border border-accent/25 bg-accent-soft/60 px-3 py-2.5 text-center dark:bg-accent/10">
          <p className="text-xs font-semibold text-accent">
            Deadline passed — set your next target
          </p>
        </div>
      )}

      {/* Collapsible Objective & Must-do rule in view mode */}
      {!editing && hasDetails && (
        <div className="mt-4 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => setDetailsOpen((open) => !open)}
            aria-expanded={detailsOpen}
            className="flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
          >
            {detailsOpen ? (
              <ChevronDown size={14} aria-hidden="true" />
            ) : (
              <ChevronRight size={14} aria-hidden="true" />
            )}
            Objective &amp; must-do rule
          </button>

          {detailsOpen && (
            <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {trimmed.objective && (
                <div className="rounded-xl bg-sidebar/60 p-3">
                  <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                    Objective
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-ink">
                    {trimmed.objective}
                  </dd>
                </div>
              )}
              {trimmed.mustDo && (
                <div className="rounded-xl bg-sidebar/60 p-3">
                  <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                    Must-do rule
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-ink">
                    {trimmed.mustDo}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}

      {!valid && dirty && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
          <TriangleAlert size={13} aria-hidden="true" />
          Add an outcome and a deadline to save.
        </p>
      )}
      {error !== null && (
        <p role="alert" className="mt-3 text-xs text-accent">
          {error}
        </p>
      )}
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
      <span className="flex items-center gap-1 text-[11px] font-medium text-muted">
        <LoaderCircle size={11} className="animate-spin" aria-hidden="true" />
        Saving
      </span>
    );
  }
  if (state === "saved") {
    return (
      <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
        <Check size={11} aria-hidden="true" />
        Saved
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="flex items-center gap-1 text-[11px] font-medium text-accent">
        <TriangleAlert size={11} aria-hidden="true" />
        Not saved
      </span>
    );
  }
  return null;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}
