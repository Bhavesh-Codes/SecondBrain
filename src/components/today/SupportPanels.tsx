import { useEffect, useId, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Clock3,
  ListChecks,
  Plus,
  ShoppingBasket,
  Trash2,
  X,
} from "lucide-react";
import type {
  Errand,
  TodayTask,
  WeeklyPriority,
} from "../../lib/viewTypes";
import {
  hasOverlappingBlocks,
  isInvalidTimeBlock,
  timeBlockedHours,
  unassignedHours,
} from "../../lib/scoring";

export function HourSubtraction({
  tasks,
  freeHours,
  readOnly,
  onSave,
}: {
  tasks: readonly TodayTask[];
  freeHours: number;
  readOnly: boolean;
  onSave: (hours: number) => Promise<unknown>;
}) {
  const [value, setValue] = useState(String(freeHours));
  const inputId = useId();

  useEffect(() => {
    setValue(String(freeHours));
  }, [freeHours]);

  const parsed = Number(value);
  const free = Number.isFinite(parsed) ? Math.min(24, Math.max(0, parsed)) : 0;
  const blocked = timeBlockedHours(tasks);
  const unassigned = unassignedHours(free, tasks);
  const invalid = tasks.filter(isInvalidTimeBlock).length;
  const overlap = hasOverlappingBlocks(tasks);

  function save() {
    if (readOnly) {
      return;
    }
    void onSave(free);
  }

  return (
    <details className="group rounded-xl border border-line bg-card">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
          <Clock3 size={17} aria-hidden="true" />
          Hour subtraction
        </span>
        <span className="text-[13px] text-muted tabular-nums">
          {blocked.toFixed(1)}h blocked · {unassigned.toFixed(1)}h free
        </span>
      </summary>

      <div className="space-y-4 border-t border-line px-5 py-4">
        <div>
          <label htmlFor={inputId} className="block text-[13px] font-medium text-muted">
            Free hours before your next fixed obligation
          </label>
          <input
            id={inputId}
            type="number"
            inputMode="decimal"
            min={0}
            max={24}
            step={0.5}
            value={value}
            disabled={readOnly}
            onChange={(event) => setValue(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
            className="mt-1.5 h-10 w-32 rounded-lg border border-line bg-surface px-3 text-[15px] tabular-nums focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-sidebar/70 px-3.5 py-2.5">
            <p className="text-[13px] text-muted">Time-blocked</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-ink">
              {blocked.toFixed(1)}h
            </p>
          </div>
          <div className="rounded-lg bg-sidebar/70 px-3.5 py-2.5">
            <p className="text-[13px] text-muted">Unassigned</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-ink">
              {unassigned.toFixed(1)}h
            </p>
          </div>
        </div>

        {(invalid > 0 || overlap) && (
          <div className="space-y-1.5 text-[13px] text-amber-800 dark:text-amber-300">
            {invalid > 0 && (
              <p className="flex items-start gap-1.5">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                {invalid} {invalid === 1 ? "task has" : "tasks have"} an invalid
                time block, so {invalid === 1 ? "it counts" : "they count"} as 0.
              </p>
            )}
            {overlap && (
              <p className="flex items-start gap-1.5">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                Two or more time blocks overlap.
              </p>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

function Panel({
  title,
  icon,
  count,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-xl border border-line bg-card">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
          {icon}
          {title}
        </span>
        <span className="text-[13px] font-medium text-muted tabular-nums">
          {count}
        </span>
      </summary>
      <div className="border-t border-line px-5 py-4">{children}</div>
    </details>
  );
}

function EmptyText({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-muted">{children}</p>;
}

export function SideBuckets({
  priorities,
  errands,
  readOnly,
  onAddPriority,
  onTogglePriority,
  onRemovePriority,
  onAddErrand,
  onToggleErrand,
  onRemoveErrand,
}: {
  priorities: readonly WeeklyPriority[];
  errands: readonly Errand[];
  readOnly: boolean;
  onAddPriority: (text: string) => Promise<unknown>;
  onTogglePriority: (id: WeeklyPriority["_id"]) => Promise<unknown>;
  onRemovePriority: (id: WeeklyPriority["_id"]) => Promise<unknown>;
  onAddErrand: (text: string) => Promise<unknown>;
  onToggleErrand: (id: Errand["_id"]) => Promise<unknown>;
  onRemoveErrand: (id: Errand["_id"]) => Promise<unknown>;
}) {
  return (
    <div className="space-y-4">
      <PriorityPanel
        priorities={priorities}
        readOnly={readOnly}
        onAdd={onAddPriority}
        onToggle={onTogglePriority}
        onRemove={onRemovePriority}
      />
      <ErrandPanel
        errands={errands}
        readOnly={readOnly}
        onAdd={onAddErrand}
        onToggle={onToggleErrand}
        onRemove={onRemoveErrand}
      />
    </div>
  );
}

function PriorityPanel({
  priorities,
  readOnly,
  onAdd,
  onToggle,
  onRemove,
}: {
  priorities: readonly WeeklyPriority[];
  readOnly: boolean;
  onAdd: (text: string) => Promise<unknown>;
  onToggle: (id: WeeklyPriority["_id"]) => Promise<unknown>;
  onRemove: (id: WeeklyPriority["_id"]) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const inputId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim().length === 0) {
      return;
    }
    await onAdd(text);
    setText("");
  }

  return (
    <Panel
      title="Weekly important"
      icon={<ListChecks size={16} aria-hidden="true" />}
      count={priorities.length}
    >
      <p className="text-xs text-muted">2–4 reminders for this week.</p>
      {priorities.length === 0 ? (
        <div className="mt-3">
          <EmptyText>No reminders set for this week.</EmptyText>
        </div>
      ) : (
        <ul className="mt-3 space-y-1">
          {priorities.map((item) => (
            <li key={item._id} className="flex items-center gap-2">
              <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={item.done}
                  disabled={readOnly}
                  onChange={() => void onToggle(item._id)}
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
                onClick={() => void onRemove(item._id)}
                disabled={readOnly}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:opacity-30"
                aria-label={`Remove reminder ${item.text}`}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {priorities.length >= 4 && (
        <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-400">
          Soft limit is 4. Fewer is sharper.
        </p>
      )}
      {!readOnly && (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            Add a weekly reminder
          </label>
          <input
            id={inputId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Add a reminder"
            maxLength={200}
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar text-ink hover:bg-hover"
            aria-label="Add weekly reminder"
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </form>
      )}
    </Panel>
  );
}

function ErrandPanel({
  errands,
  readOnly,
  onAdd,
  onToggle,
  onRemove,
}: {
  errands: readonly Errand[];
  readOnly: boolean;
  onAdd: (text: string) => Promise<unknown>;
  onToggle: (id: Errand["_id"]) => Promise<unknown>;
  onRemove: (id: Errand["_id"]) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const inputId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim().length === 0) {
      return;
    }
    await onAdd(text);
    setText("");
  }

  return (
    <Panel
      title="Errands"
      icon={<ShoppingBasket size={16} aria-hidden="true" />}
      count={errands.length}
    >
      <p className="text-xs text-muted">Always 0 points. Errands never count.</p>
      {errands.length === 0 ? (
        <div className="mt-3">
          <EmptyText>No errands waiting.</EmptyText>
        </div>
      ) : (
        <ul className="mt-3 space-y-1">
          {errands.map((item) => (
            <li key={item._id} className="flex items-center gap-2">
              <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={item.done}
                  disabled={readOnly}
                  onChange={() => void onToggle(item._id)}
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
                onClick={() => void onRemove(item._id)}
                disabled={readOnly}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:opacity-30"
                aria-label={`Delete errand ${item.text}`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            Add an errand
          </label>
          <input
            id={inputId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Add an errand"
            maxLength={200}
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar text-ink hover:bg-hover"
            aria-label="Add errand"
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </form>
      )}
    </Panel>
  );
}
