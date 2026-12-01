import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Flag,
  ListChecks,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  IMPORTANCE_LEVELS,
  PILLAR_COLORS,
  TASK_STATUS_LABELS,
  type Importance,
  type PillarKey,
  type PillarSetting,
  type PriorityLabel,
  type TaskStatus,
} from "../../lib/config";
import {
  NEXT_TASK_STATUS,
  StatusBox,
  resolveItemStatus,
} from "../StatusBox";
import { addDays, formatDateMedium, isDateString } from "../../lib/dates";
import {
  deadlineCountdown,
  derivePriority,
  type CountdownTone,
} from "../../lib/scoring";
import type { DeadlineItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

type GoalFilter = "All" | PriorityLabel;

const FILTERS: readonly GoalFilter[] = [
  "All",
  "Critical",
  "High",
  "Medium",
  "Done",
];

const PILLAR_CARD_BG: Record<PillarKey, string> = {
  career: "bg-pastel-violet border-violet-500/20",
  fitness: "bg-pastel-rose border-pink-500/20",
  intelligence: "bg-pastel-sky border-blue-500/20",
};

const COUNTDOWN_STYLES: Record<CountdownTone, string> = {
  danger: "font-semibold text-accent",
  warning: "font-semibold text-amber-700 dark:text-amber-300",
  neutral: "text-muted",
  done: "text-emerald-700 dark:text-emerald-300",
};

export interface AddSecondaryGoalInput {
  title: string;
  pillar: PillarKey;
  dueDate: string;
  importance: Importance;
  urgency: Importance;
  milestones?: { id: string; text: string; done: boolean }[];
}

export function DeadlinesPanel({
  deadlines,
  pillars,
  today,
  readOnly,
  onAdd,
  onToggle,
  onRemove,
  onAddMilestone,
  onToggleMilestone,
  onSetMilestoneStatus,
  onRemoveMilestone,
}: {
  deadlines: readonly DeadlineItem[];
  pillars: readonly PillarSetting[];
  today: string;
  readOnly: boolean;
  onAdd: (input: AddSecondaryGoalInput) => Promise<unknown>;
  onToggle: (id: Id<"deadlines">) => Promise<unknown>;
  onRemove: (id: Id<"deadlines">) => Promise<unknown>;
  onAddMilestone: (id: Id<"deadlines">, text: string) => Promise<unknown>;
  onToggleMilestone: (
    id: Id<"deadlines">,
    milestoneId: string,
  ) => Promise<unknown>;
  onSetMilestoneStatus: (
    id: Id<"deadlines">,
    milestoneId: string,
    status: TaskStatus,
  ) => Promise<unknown>;
  onRemoveMilestone: (
    id: Id<"deadlines">,
    milestoneId: string,
  ) => Promise<unknown>;
}) {
  const [filter, setFilter] = useState<GoalFilter>("All");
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
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-pastel-coral text-accent">
            <Flag size={17} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Secondary goals
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Longer-horizon targets with milestones, ranked by importance &amp; urgency.
            </p>
          </div>
        </div>
        {!readOnly && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Plus size={16} aria-hidden="true" />
            Add goal
          </button>
        )}
      </div>

      {adding && (
        <div className="panel-reveal rounded-xl border border-line bg-card p-5">
          <SecondaryGoalForm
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
        aria-label="Filter secondary goals by priority"
        className="flex flex-wrap gap-1.5"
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
              className={`min-h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                active
                  ? "border-accent/30 bg-pastel-coral font-semibold text-accent"
                  : "border-line bg-card text-muted hover:bg-hover hover:text-ink"
              }`}
            >
              {entry}
              <span className="ml-1.5 tabular-nums opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-line bg-card px-5 py-12 text-center">
          <p className="text-[15px] text-muted">
            {deadlines.length === 0
              ? "No secondary goals yet. Add targets and break them into milestones."
              : `No ${filter.toLowerCase()} goals right now.`}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map(({ item, priority, countdown }) => (
            <SecondaryGoalRow
              key={item._id}
              item={item}
              pillarLabel={
                pillars.find((p) => p.key === item.pillar)?.label ?? item.pillar
              }
              priority={priority}
              countdown={countdown}
              readOnly={readOnly}
              onToggle={() => onToggle(item._id)}
              onRemove={() => onRemove(item._id)}
              onAddMilestone={(text) => onAddMilestone(item._id, text)}
              onToggleMilestone={(mId) => onToggleMilestone(item._id, mId)}
              onSetMilestoneStatus={(mId, status) =>
                onSetMilestoneStatus(item._id, mId, status)
              }
              onRemoveMilestone={(mId) => onRemoveMilestone(item._id, mId)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function SecondaryGoalRow({
  item,
  pillarLabel,
  priority,
  countdown,
  readOnly,
  onToggle,
  onRemove,
  onAddMilestone,
  onToggleMilestone: _onToggleMilestone,
  onSetMilestoneStatus,
  onRemoveMilestone,
}: {
  item: DeadlineItem;
  pillarLabel: string;
  priority: PriorityLabel;
  countdown: { label: string; tone: CountdownTone };
  readOnly: boolean;
  onToggle: () => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  onAddMilestone: (text: string) => Promise<unknown>;
  onToggleMilestone: (milestoneId: string) => Promise<unknown>;
  onSetMilestoneStatus: (
    milestoneId: string,
    status: TaskStatus,
  ) => Promise<unknown>;
  onRemoveMilestone: (milestoneId: string) => Promise<unknown>;
}) {
  const [expanded, setExpanded] = useState(
    (item.milestones?.length ?? 0) > 0 && !item.done,
  );
  const [newMilestone, setNewMilestone] = useState("");
  const [addingM, setAddingM] = useState(false);
  const prevDoneRef = useRef(item.done);

  useEffect(() => {
    if (!prevDoneRef.current && item.done) {
      setExpanded(false);
    }
    prevDoneRef.current = item.done;
  }, [item.done]);

  const milestones = item.milestones ?? [];
  const doneCount = milestones.filter(
    (m) => resolveItemStatus(m) === "done",
  ).length;
  const pct =
    milestones.length === 0
      ? item.done
        ? 100
        : 0
      : Math.round((doneCount / milestones.length) * 100);

  async function handleAddMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = newMilestone.trim();
    if (!cleaned) return;
    setAddingM(true);
    try {
      await onAddMilestone(cleaned);
      setNewMilestone("");
    } finally {
      setAddingM(false);
    }
  }

  return (
    <li
      className={`flex flex-col justify-between rounded-xl border p-5 transition-opacity ${
        item.done
          ? "border-emerald-500/20 bg-pastel-sage opacity-80"
          : PILLAR_CARD_BG[item.pillar]
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3
              className={`font-display text-xl font-bold leading-snug tracking-tight ${
                item.done ? "text-muted line-through" : "text-ink"
              }`}
            >
              {item.title}
            </h3>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <CalendarClock size={14} className="text-muted" aria-hidden="true" />
                {formatDateMedium(item.dueDate)}
              </span>
              <span className="text-muted" aria-hidden="true">·</span>
              <span className={COUNTDOWN_STYLES[countdown.tone]}>
                {countdown.label}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (!item.done) {
                  setExpanded(false);
                }
                void onToggle();
              }}
              disabled={readOnly}
              aria-label={`Mark ${item.title} ${item.done ? "open" : "done"}`}
              title={item.done ? "Reopen goal" : "Complete goal"}
              className="grid size-9 place-items-center rounded-lg bg-card/80 hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
            >
              <StatusBox
                status={item.done ? "done" : "not_started"}
                size="sm"
              />
            </button>
            <button
              type="button"
              onClick={() => void onRemove()}
              disabled={readOnly}
              className="grid size-9 place-items-center rounded-lg text-muted hover:bg-card/80 hover:text-accent disabled:cursor-not-allowed disabled:opacity-30"
              aria-label={`Delete ${item.title}`}
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Milestone progress indicator + quiet category/priority */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-accent"
            >
              {expanded ? (
                <ChevronDown size={14} aria-hidden="true" />
              ) : (
                <ChevronRight size={14} aria-hidden="true" />
              )}
              <ListChecks size={14} aria-hidden="true" />
              <span>
                {milestones.length > 0
                  ? `${doneCount} of ${milestones.length} milestones`
                  : "Milestones"}
              </span>
              {milestones.length > 0 && (
                <span className="text-muted tabular-nums">({pct}%)</span>
              )}
            </button>

            <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: PILLAR_COLORS[item.pillar] }}
                aria-hidden="true"
              />
              {pillarLabel}
              <span aria-hidden="true">·</span>
              <span
                className={
                  priority === "Critical"
                    ? "font-medium text-accent"
                    : priority === "High"
                      ? "font-medium text-amber-700 dark:text-amber-300"
                      : undefined
                }
              >
                {priority}
              </span>
            </span>
          </div>

          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-card/80">
            <div
              className="h-full rounded-full transition-[width] duration-200"
              style={{
                width: `${pct}%`,
                backgroundColor: PILLAR_COLORS[item.pillar],
              }}
            />
          </div>
        </div>
      </div>

      {expanded && (
        <div className="panel-reveal mt-4 rounded-lg border border-line/70 bg-card/85 p-3.5">
          {milestones.length > 0 ? (
            <ul className="space-y-1">
              {milestones.map((m) => {
                const mStatus = resolveItemStatus(m);
                const nextStatus = NEXT_TASK_STATUS[mStatus];
                const mDone = mStatus === "done";
                return (
                  <li key={m.id} className="flex items-center gap-2 text-[14px]">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => void onSetMilestoneStatus(m.id, nextStatus)}
                      aria-label={`Milestone ${m.text}: ${TASK_STATUS_LABELS[mStatus]}. Click to mark ${TASK_STATUS_LABELS[nextStatus]}.`}
                      title={`Status: ${TASK_STATUS_LABELS[mStatus]} (click to advance)`}
                      className="-ml-1 grid size-8 shrink-0 place-items-center rounded-md hover:bg-hover/70 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <StatusBox status={mStatus} size="sm" />
                    </button>
                    <span
                      className={`min-w-0 flex-1 leading-snug ${
                        mDone ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {m.text}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => void onRemoveMilestone(m.id)}
                        className="grid size-7 shrink-0 place-items-center rounded text-muted hover:bg-hover hover:text-accent"
                        aria-label={`Remove milestone ${m.text}`}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[13px] text-muted">
              Break this goal into concrete milestones below.
            </p>
          )}

          {!readOnly && (
            <form onSubmit={handleAddMilestone} className="mt-3 flex gap-2">
              <input
                value={newMilestone}
                disabled={addingM}
                onChange={(event) => setNewMilestone(event.target.value)}
                placeholder="Add a milestone..."
                maxLength={200}
                className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[13px] focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={addingM || newMilestone.trim().length === 0}
                className="h-9 rounded-lg bg-accent px-3 text-[13px] font-semibold text-white disabled:opacity-40"
              >
                Add
              </button>
            </form>
          )}
        </div>
      )}
    </li>
  );
}

function SecondaryGoalForm({
  pillars,
  today,
  onSubmit,
  onCancel,
}: {
  pillars: readonly PillarSetting[];
  today: string;
  onSubmit: (input: AddSecondaryGoalInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [pillar, setPillar] = useState<PillarKey>(pillars[0]?.key ?? "career");
  const [dueDate, setDueDate] = useState(addDays(today, 14));
  const [importance, setImportance] = useState<Importance>("High");
  const [urgency, setUrgency] = useState<Importance>("Medium");
  const [milestones, setMilestones] = useState<
    { id: string; text: string; done: boolean }[]
  >([]);
  const [draftMilestone, setDraftMilestone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const prefix = useId();

  function addDraftMilestone() {
    const cleaned = draftMilestone.trim();
    if (!cleaned) return;
    setMilestones((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text: cleaned, done: false },
    ]);
    setDraftMilestone("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (title.trim().length === 0) {
      setError("Give the goal a title.");
      return;
    }
    if (!isDateString(dueDate)) {
      setError("Choose a target date.");
      return;
    }
    const pending = draftMilestone.trim();
    const finalMilestones = pending
      ? [
          ...milestones,
          { id: crypto.randomUUID(), text: pending, done: false },
        ]
      : milestones;

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        pillar,
        dueDate,
        importance,
        urgency,
        ...(finalMilestones.length > 0 ? { milestones: finalMilestones } : {}),
      });
    } catch {
      setError("Could not save the goal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
          New secondary goal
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
          Goal
        </label>
        <input
          id={`${prefix}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What milestone or secondary goal are you hitting?"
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
            Target date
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

      {/* Initial milestones builder */}
      <div className="space-y-2 rounded-lg border border-line bg-surface/60 p-3">
        <p className="text-xs font-medium text-muted">
          Milestones / steps (optional)
        </p>
        {milestones.length > 0 && (
          <ul className="space-y-1">
            {milestones.map((m) => (
              <li key={m.id} className="flex items-center gap-2 text-xs">
                <span className="min-w-0 flex-1 truncate">{m.text}</span>
                <button
                  type="button"
                  onClick={() =>
                    setMilestones((prev) => prev.filter((x) => x.id !== m.id))
                  }
                  className="grid size-6 place-items-center rounded text-muted hover:bg-hover hover:text-accent"
                  aria-label={`Remove ${m.text}`}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input
            value={draftMilestone}
            onChange={(event) => setDraftMilestone(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addDraftMilestone();
              }
            }}
            placeholder="Add a milestone step..."
            maxLength={200}
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={addDraftMilestone}
            disabled={draftMilestone.trim().length === 0}
            className="h-9 rounded-lg border border-line bg-card px-2.5 text-xs font-medium hover:bg-hover disabled:opacity-50"
          >
            Add step
          </button>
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
          {saving ? "Saving..." : "Add goal"}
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
