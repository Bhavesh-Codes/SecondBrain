import { useEffect, useId, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { addDays, formatWeekRange } from "../../lib/dates";
import type { WeekReview, WeeklyPriority } from "../../lib/viewTypes";

type SaveState = "idle" | "saving" | "saved" | "error";

export function SundayFlow({
  weekStartDate,
  points,
  percentage,
  win,
  review,
  nextWeekPriorities,
  hasTasks,
  readOnly,
  onSaveReview,
  onDeleteReview,
  onCloneNextWeek,
  onAddPriority,
  onTogglePriority,
  onRemovePriority,
}: {
  weekStartDate: string;
  points: number;
  percentage: number;
  win: boolean;
  review: WeekReview;
  nextWeekPriorities: readonly WeeklyPriority[];
  hasTasks: boolean;
  readOnly: boolean;
  onSaveReview: (input: {
    shortcoming: string;
    rootReason: string;
  }) => Promise<unknown>;
  onDeleteReview: () => Promise<unknown>;
  onCloneNextWeek: () => Promise<number>;
  onAddPriority: (text: string) => Promise<unknown>;
  onTogglePriority: (id: WeeklyPriority["_id"]) => Promise<unknown>;
  onRemovePriority: (id: WeeklyPriority["_id"]) => Promise<unknown>;
}) {
  const [shortcoming, setShortcoming] = useState(review?.shortcoming ?? "");
  const [rootReason, setRootReason] = useState(review?.rootReason ?? "");
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [cloneState, setCloneState] = useState<SaveState>("idle");
  const [cloneMessage, setCloneMessage] = useState<string | null>(null);
  const nextWeek = addDays(weekStartDate, 7);

  useEffect(() => {
    setShortcoming(review?.shortcoming ?? "");
    setRootReason(review?.rootReason ?? "");
    setState("idle");
    setError(null);
  }, [review?._id, review?.shortcoming, review?.rootReason, weekStartDate]);

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || (shortcoming.trim() === "" && rootReason.trim() === "")) {
      return;
    }
    setState("saving");
    setError(null);
    try {
      await onSaveReview({ shortcoming, rootReason });
      setState("saved");
    } catch (caught) {
      setState("error");
      setError(caught instanceof Error ? caught.message : "Could not save.");
    }
  }

  async function deleteReview() {
    if (readOnly) {
      return;
    }
    setState("saving");
    setError(null);
    try {
      await onDeleteReview();
      setShortcoming("");
      setRootReason("");
      setState("idle");
    } catch (caught) {
      setState("error");
      setError(caught instanceof Error ? caught.message : "Could not delete.");
    }
  }

  async function cloneNextWeek() {
    if (readOnly) {
      return;
    }
    setCloneState("saving");
    setCloneMessage(null);
    try {
      const count = await onCloneNextWeek();
      setCloneState("saved");
      setCloneMessage(
        count === 1
          ? "1 task copied into next week."
          : `${count} tasks copied into next week.`,
      );
    } catch (caught) {
      setCloneState("error");
      setCloneMessage(
        caught instanceof Error ? caught.message : "Could not clone the week.",
      );
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line bg-card p-5">
        <div className="flex items-start gap-4">
          <StepNumber value={1} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              This week’s result
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              {formatWeekRange(weekStartDate)}
            </p>
            <div className="mt-3 flex flex-wrap items-baseline gap-3 tabular-nums">
              <p className="font-display text-4xl font-bold tracking-tight text-ink">
                {points}
                <span className="font-sans text-[15px] font-medium text-muted"> / 120</span>
              </p>
              <span className="text-[15px] font-semibold text-muted">
                {percentage}%
              </span>
              <span className="text-muted" aria-hidden="true">·</span>
              <span
                className={`text-[15px] font-semibold ${
                  win
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-muted"
                }`}
              >
                {win ? "Win" : "Loss"}
              </span>
            </div>
            <p className="mt-2 text-[15px] text-muted">
              {win
                ? "You cleared 50%. Keep the standard, not the streak."
                : "Below 61 points. Find the one shortcoming, not an excuse."}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-card p-5">
        <div className="flex items-start gap-4">
          <StepNumber value={2} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              The shortcoming
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Name what slipped and the reason underneath it.
            </p>
            <form onSubmit={saveReview} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor={`${weekStartDate}-shortcoming`}
                  className="block text-[13px] font-medium text-muted"
                >
                  Shortcoming
                </label>
                <textarea
                  id={`${weekStartDate}-shortcoming`}
                  value={shortcoming}
                  disabled={readOnly}
                  maxLength={2000}
                  rows={3}
                  onChange={(event) => {
                    setShortcoming(event.target.value);
                    setState("idle");
                  }}
                  placeholder="What did not happen that should have?"
                  className="mt-1.5 w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
                />
              </div>
              <div>
                <label
                  htmlFor={`${weekStartDate}-root`}
                  className="block text-[13px] font-medium text-muted"
                >
                  Root reason
                </label>
                <textarea
                  id={`${weekStartDate}-root`}
                  value={rootReason}
                  disabled={readOnly}
                  maxLength={2000}
                  rows={3}
                  onChange={(event) => {
                    setRootReason(event.target.value);
                    setState("idle");
                  }}
                  placeholder="Why did it really happen?"
                  className="mt-1.5 w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
                />
              </div>
              {error !== null && (
                <p role="alert" className="text-[13px] text-accent">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={
                    readOnly ||
                    state === "saving" ||
                    (shortcoming.trim() === "" && rootReason.trim() === "")
                  }
                  className="flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {state === "saving" ? (
                    <LoaderCircle
                      size={15}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Check size={15} aria-hidden="true" />
                  )}
                  Save review
                </button>
                {review !== null && (
                  <button
                    type="button"
                    onClick={() => void deleteReview()}
                    disabled={readOnly || state === "saving"}
                    className="flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[14px] font-medium text-muted hover:bg-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Delete
                  </button>
                )}
                {state === "saved" && (
                  <span className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">
                    Saved
                  </span>
                )}
              </div>
            </form>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-card p-5">
        <div className="flex items-start gap-4">
          <StepNumber value={3} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Set up next week
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Next week starts {formatWeekRange(nextWeek)}.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void cloneNextWeek()}
                disabled={readOnly || cloneState === "saving" || !hasTasks}
                className="flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cloneState === "saving" ? (
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
                Clone this week into next week
              </button>
              {!hasTasks && (
                <span className="text-xs text-muted">
                  This week has no tasks to copy.
                </span>
              )}
              {cloneMessage !== null && (
                <span
                  className={`text-xs font-medium ${
                    cloneState === "error" ? "text-accent" : "text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {cloneMessage}
                </span>
              )}
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold text-muted">
                Next week’s important items
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                2–4 reminders. Fewer is sharper.
              </p>
              {nextWeekPriorities.length === 0 ? (
                <p className="mt-2 text-xs text-muted">
                  No reminders set for next week.
                </p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {nextWeekPriorities.map((item) => (
                    <li key={item._id} className="flex items-center gap-2">
                      <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={item.done}
                          disabled={readOnly}
                          onChange={() => void onTogglePriority(item._id)}
                          className="size-4 shrink-0 accent-[var(--color-accent)]"
                        />
                        <span
                          className={`text-sm ${item.done ? "text-muted line-through" : ""}`}
                        >
                          {item.text}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void onRemovePriority(item._id)}
                        disabled={readOnly}
                        aria-label={`Remove reminder ${item.text}`}
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:opacity-30"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {nextWeekPriorities.length >= 4 && (
                <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-400">
                  Soft limit is 4. Fewer is sharper.
                </p>
              )}
              {!readOnly && (
                <NextPriorityForm onAdd={onAddPriority} />
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function NextPriorityForm({
  onAdd,
}: {
  onAdd: (text: string) => Promise<unknown>;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim() === "" || saving) {
      return;
    }
    setSaving(true);
    try {
      await onAdd(text);
      setText("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <label htmlFor={id} className="sr-only">
        Add a next-week reminder
      </label>
      <input
        id={id}
        value={text}
        maxLength={200}
        disabled={saving}
        onChange={(event) => setText(event.target.value)}
        placeholder="Add a next-week reminder"
        className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
      />
      <button
        type="submit"
        disabled={saving || text.trim() === ""}
        aria-label="Add next-week reminder"
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar text-ink hover:bg-hover disabled:opacity-50"
      >
        <Plus size={15} aria-hidden="true" />
      </button>
    </form>
  );
}

function StepNumber({ value }: { value: number }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent dark:bg-accent/15">
      {value}
    </span>
  );
}
