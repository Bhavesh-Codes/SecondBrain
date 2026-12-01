import { useId, useState, type FormEvent } from "react";
import { CalendarClock, Check, Plus, Trash2, X } from "lucide-react";
import {
  IMPORTANCE_LEVELS,
  PILLAR_BADGE_CLASSES,
  PILLAR_COLORS,
  type Importance,
  type PillarKey,
  type PillarSetting,
  type PriorityLabel,
} from "../../lib/config";
import { addDays, formatDateMedium, isDateString } from "../../lib/dates";
import {
  deadlineCountdown,
  derivePriority,
  type CountdownTone,
} from "../../lib/scoring";
import type { DeadlineItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

type DeadlineFilter = "All" | PriorityLabel;

const FILTERS: readonly DeadlineFilter[] = [
  "All",
  "Critical",
  "High",
  "Medium",
  "Done",
];

const PRIORITY_STYLES: Record<PriorityLabel, string> = {
  Critical: "bg-accent/15 text-accent border-accent/30",
  High: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
  Medium: "bg-sidebar text-muted border-line",
  Done: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
};

const COUNTDOWN_STYLES: Record<CountdownTone, string> = {
  danger: "font-semibold text-accent",
  warning: "font-semibold text-amber-700 dark:text-amber-300",
  neutral: "text-muted",
  done: "text-emerald-700 dark:text-emerald-300",
};

export interface AddDeadlineInput {
  title: string;
  pillar: PillarKey;
  dueDate: string;
  importance: Importance;
  urgency: Importance;
}

export function DeadlinesPanel({
  deadlines,
  pillars,
  today,
  readOnly,
  onAdd,
  onToggle,
  onRemove,
}: {
  deadlines: readonly DeadlineItem[];
  pillars: readonly PillarSetting[];
  today: string;
  readOnly: boolean;
  onAdd: (input: AddDeadlineInput) => Promise<unknown>;
  onToggle: (id: Id<"deadlines">) => Promise<unknown>;
  onRemove: (id: Id<"deadlines">) => Promise<unknown>;
}) {
  const [filter, setFilter] = useState<DeadlineFilter>("All");
  const [adding, setAdding] = useState(false);

  const enriched = deadlines
    .map((item) => ({
      item,
      priority: derivePriority(item.importance, item.urgency, item.done),
      countdown: deadlineCountdown(item.dueDate, today, item.done),
    }))
    .sort((a, b) => {
      if (a.item.done !== b.item.done) {
        return a.item.done ? 1 : -1;
      }
      return a.item.dueDate.localeCompare(b.item.dueDate);
    });

  const visible =
    filter === "All"
      ? enriched
      : enriched.filter((entry) => entry.priority === filter);

  return (
    <section className="rounded-xl border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">Deadlines</h2>
          <p className="mt-0.5 text-xs text-muted">
            Priority is derived from importance and urgency. Open items sort by date.
          </p>
        </div>
        {!readOnly && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-semibold text-white"
          >
            <Plus size={16} aria-hidden="true" />
            Add deadline
          </button>
        )}
      </div>

      {adding && (
        <div className="border-b border-line px-5 py-4">
          <DeadlineForm
            pillars={pillars}
            today={today}
            onSubmit={async (input) => {
              await onAdd(input);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      <div
        role="tablist"
        aria-label="Filter deadlines by priority"
        className="flex flex-wrap gap-1.5 border-b border-line px-5 py-3"
      >
        {FILTERS.map((entry) => {
          const count =
            entry === "All"
              ? enriched.length
              : enriched.filter((row) => row.priority === entry).length;
          const active = filter === entry;
          return (
            <button
              key={entry}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(entry)}
              className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                active
                  ? "border-accent/30 bg-accent-soft text-accent dark:bg-accent/15"
                  : "border-line bg-surface text-muted hover:bg-hover hover:text-ink"
              }`}
            >
              {entry}
              <span className="ml-1.5 tabular-nums opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-muted">
            {deadlines.length === 0
              ? "No deadlines yet. Add upcoming milestones with real due dates."
              : `No ${filter.toLowerCase()} deadlines right now.`}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {visible.map(({ item, priority, countdown }) => {
            const pillar = pillars.find((p) => p.key === item.pillar);
            return (
              <li
                key={item._id}
                className={`border-l-4 px-4 py-3.5 transition-opacity sm:px-5 ${
                  item.done ? "opacity-70" : ""
                }`}
                style={{ borderLeftColor: PILLAR_COLORS[item.pillar] }}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => void onToggle(item._id)}
                    disabled={readOnly}
                    aria-label={`Mark ${item.title} ${item.done ? "open" : "done"}`}
                    className="-ml-1 grid size-10 shrink-0 place-items-center rounded-lg hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {item.done ? (
                      <span className="grid size-5 place-items-center rounded-md bg-emerald-600 text-white">
                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="size-5 rounded-md border-2 border-muted/50 bg-surface" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1 pt-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-sm font-semibold leading-snug sm:text-base ${
                          item.done ? "text-muted line-through" : "text-ink"
                        }`}
                      >
                        {item.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => void onRemove(item._id)}
                        disabled={readOnly}
                        className="-mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 font-semibold ${PILLAR_BADGE_CLASSES[item.pillar]}`}
                      >
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: PILLAR_COLORS[item.pillar] }}
                          aria-hidden="true"
                        />
                        {pillar?.label ?? item.pillar}
                      </span>

                      <span
                        className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-semibold ${PRIORITY_STYLES[priority]}`}
                      >
                        {priority}
                      </span>

                      <span className={`whitespace-nowrap ${COUNTDOWN_STYLES[countdown.tone]}`}>
                        {countdown.label}
                      </span>

                      <span className="flex items-center gap-1 whitespace-nowrap text-muted">
                        <CalendarClock size={12} aria-hidden="true" />
                        {formatDateMedium(item.dueDate)}
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DeadlineForm({
  pillars,
  today,
  onSubmit,
  onCancel,
}: {
  pillars: readonly PillarSetting[];
  today: string;
  onSubmit: (input: AddDeadlineInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [pillar, setPillar] = useState<PillarKey>(pillars[0]?.key ?? "career");
  const [dueDate, setDueDate] = useState(addDays(today, 7));
  const [importance, setImportance] = useState<Importance>("High");
  const [urgency, setUrgency] = useState<Importance>("Medium");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const prefix = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (title.trim().length === 0) {
      setError("Give the deadline a title.");
      return;
    }
    if (!isDateString(dueDate)) {
      setError("Choose a due date.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        pillar,
        dueDate,
        importance,
        urgency,
      });
    } catch {
      setError("Could not save the deadline.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
          New deadline
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
          aria-label="Cancel"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${prefix}-title`}
          className="block text-xs font-medium text-muted"
        >
          Milestone
        </label>
        <input
          id={`${prefix}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What must be shipped or completed?"
          maxLength={200}
          autoFocus
          className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="space-y-1.5">
          <label
            htmlFor={`${prefix}-pillar`}
            className="block text-xs font-medium text-muted"
          >
            Pillar
          </label>
          <select
            id={`${prefix}-pillar`}
            value={pillar}
            onChange={(event) => setPillar(event.target.value as PillarKey)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          >
            {pillars.map((entry) => (
              <option key={entry.key} value={entry.key}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${prefix}-due`}
            className="block text-xs font-medium text-muted"
          >
            Due date
          </label>
          <input
            id={`${prefix}-due`}
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${prefix}-importance`}
            className="block text-xs font-medium text-muted"
          >
            Importance
          </label>
          <select
            id={`${prefix}-importance`}
            value={importance}
            onChange={(event) => setImportance(event.target.value as Importance)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          >
            {IMPORTANCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${prefix}-urgency`}
            className="block text-xs font-medium text-muted"
          >
            Urgency
          </label>
          <select
            id={`${prefix}-urgency`}
            value={urgency}
            onChange={(event) => setUrgency(event.target.value as Importance)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          >
            {IMPORTANCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-accent">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Saving..." : "Add deadline"}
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
