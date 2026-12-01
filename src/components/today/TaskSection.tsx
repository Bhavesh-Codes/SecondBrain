import { useId, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDot,
  GripVertical,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  PILLAR_BADGE_CLASSES,
  PILLAR_COLORS,
  POINT_WEIGHTS,
  TASK_POINTS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type PillarSetting,
  type TaskStatus,
} from "../../lib/config";
import { isInvalidTimeBlock } from "../../lib/scoring";
import { parseTimeToMinutes } from "../../lib/dates";
import type {
  CreateTaskInput,
  SubtaskItem,
  TaskActions,
  TodayTask,
  UpdateTaskInput,
} from "../../lib/viewTypes";

interface TaskSectionProps {
  tasks: TodayTask[];
  pillars: readonly PillarSetting[];
  readOnly: boolean;
  actions: TaskActions;
  title?: string;
  description?: string;
  emptyText?: string;
  requireTimes?: boolean;
  onFocus?: (taskId: TodayTask["_id"]) => void;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: "in_progress",
  in_progress: "done",
  done: "not_started",
};

const STATUS_SEGMENT_STYLES: Record<TaskStatus, string> = {
  not_started:
    "bg-card text-ink shadow-xs border-line",
  in_progress:
    "bg-amber-500/15 text-amber-700 border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-300",
  done:
    "bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:bg-emerald-500/20 dark:text-emerald-300",
};

export function TaskSection({
  tasks,
  pillars,
  readOnly,
  actions,
  title = "Today’s weighted schedule",
  description = "Tasks score only when done. Times keep the day honest.",
  emptyText = "Nothing scheduled yet. Add a time-blocked task to start the day.",
  requireTimes = true,
  onFocus,
}: TaskSectionProps) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<TodayTask["_id"] | null>(null);
  const [draggedId, setDraggedId] = useState<TodayTask["_id"] | null>(null);

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= tasks.length) {
      return;
    }
    const ids = tasks.map((task) => task._id);
    const current = ids[index];
    const other = ids[target];
    if (current === undefined || other === undefined) {
      return;
    }
    ids[index] = other;
    ids[target] = current;
    void actions.reorder(ids);
  }

  function dropOn(targetId: TodayTask["_id"]) {
    if (draggedId === null || draggedId === targetId) {
      return;
    }
    const ids = tasks.map((task) => task._id);
    const from = ids.indexOf(draggedId);
    const to = ids.indexOf(targetId);
    if (from === -1 || to === -1) {
      return;
    }
    const [moved] = ids.splice(from, 1);
    if (moved !== undefined) {
      ids.splice(to, 0, moved);
    }
    setDraggedId(null);
    void actions.reorder(ids);
  }

  return (
    <section className="rounded-xl border border-line bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
        {!readOnly && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-semibold text-white"
          >
            <Plus size={16} aria-hidden="true" />
            Add task
          </button>
        )}
      </div>

      {adding && (
        <div className="border-b border-line px-5 py-4">
          <TaskForm
            pillars={pillars}
            requireTimes={requireTimes}
            onSubmit={async (input) => {
              await actions.create(input);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-muted">{emptyText}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {tasks.map((task, index) => (
            <li
              key={task._id}
              draggable={!readOnly}
              onDragStart={() => setDraggedId(task._id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => dropOn(task._id)}
              className={draggedId === task._id ? "opacity-60" : undefined}
            >
              <TaskRow
                task={task}
                pillars={pillars}
                readOnly={readOnly}
                isFirst={index === 0}
                isLast={index === tasks.length - 1}
                onStatus={(status) => void actions.setStatus(task._id, status)}
                onAlarm={() => void actions.toggleAlarm(task._id)}
                onMove={(delta) => move(index, delta)}
                onDelete={() => void actions.remove(task._id)}
                onEdit={() => setEditingId(task._id)}
                onFocus={onFocus ? () => onFocus(task._id) : undefined}
                onAddSubtask={(text, points) =>
                  actions.addSubtask(task._id, text, points)
                }
                onToggleSubtask={(subtaskId) =>
                  actions.toggleSubtask(task._id, subtaskId)
                }
                onRemoveSubtask={(subtaskId) =>
                  actions.removeSubtask(task._id, subtaskId)
                }
              />
              {editingId === task._id && (
                <div className="border-t border-line bg-sidebar/40 px-5 py-4">
                  <TaskForm
                    pillars={pillars}
                    initial={task}
                    requireTimes={false}
                    onSubmit={async (input) => {
                      await actions.update({
                        id: task._id,
                        ...input,
                      } satisfies UpdateTaskInput);
                      setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TaskRow({
  task,
  pillars,
  readOnly,
  isFirst,
  isLast,
  onStatus,
  onAlarm,
  onMove,
  onDelete,
  onEdit,
  onFocus,
  onAddSubtask,
  onToggleSubtask,
  onRemoveSubtask,
}: {
  task: TodayTask;
  pillars: readonly PillarSetting[];
  readOnly: boolean;
  isFirst: boolean;
  isLast: boolean;
  onStatus: (status: TaskStatus) => void;
  onAlarm: () => void;
  onMove: (delta: number) => void;
  onDelete: () => void;
  onEdit: () => void;
  onFocus?: () => void;
  onAddSubtask: (text: string, points?: number) => Promise<unknown>;
  onToggleSubtask: (subtaskId: string) => Promise<unknown>;
  onRemoveSubtask: (subtaskId: string) => Promise<unknown>;
}) {
  const done = task.status === "done";
  const inProgress = task.status === "in_progress";
  const pillar = pillars.find((entry) => entry.key === task.pillar);
  const invalid = isInvalidTimeBlock(task);
  const missingTime = !task.startTime || !task.until;

  const subtasks = task.subtasks ?? [];
  const [subtasksOpen, setSubtasksOpen] = useState(subtasks.length > 0);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);

  const completedSubtasks = subtasks.filter((item) => item.done).length;
  const totalSubPoints = subtasks.reduce(
    (sum, item) => sum + (item.points ?? 0),
    0,
  );
  const earnedSubPoints = subtasks.reduce(
    (sum, item) => sum + (item.done ? (item.points ?? 0) : 0),
    0,
  );

  return (
    <div
      className={`border-l-4 transition-colors ${
        inProgress ? "bg-amber-500/[0.06]" : ""
      } ${done ? "opacity-75" : ""}`}
      style={{ borderLeftColor: PILLAR_COLORS[task.pillar] }}
    >
      <div className="px-3.5 py-3.5 sm:px-5">
        {/* Top row: status toggle + title + desktop actions / mobile overflow */}
        <div className="flex items-start gap-2.5">
          <span
            className="mt-2.5 hidden cursor-grab text-muted lg:block"
            title="Drag to reorder"
            aria-hidden="true"
          >
            <GripVertical size={16} />
          </span>

          {/* 3-state visual status button */}
          <button
            type="button"
            onClick={() => onStatus(NEXT_STATUS[task.status])}
            disabled={readOnly}
            aria-label={`${task.title}: ${TASK_STATUS_LABELS[task.status]}. Click to mark ${TASK_STATUS_LABELS[NEXT_STATUS[task.status]]}.`}
            title={`Status: ${TASK_STATUS_LABELS[task.status]} (click to advance)`}
            className="-ml-1 grid size-10 shrink-0 place-items-center rounded-lg hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {done ? (
              <span className="grid size-6 place-items-center rounded-md bg-emerald-600 text-white">
                <Check size={15} strokeWidth={2.5} aria-hidden="true" />
              </span>
            ) : inProgress ? (
              <span className="grid size-6 place-items-center rounded-md border-2 border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <CircleDot size={13} strokeWidth={2.5} aria-hidden="true" />
              </span>
            ) : (
              <span className="size-6 rounded-md border-2 border-muted/50 bg-surface" />
            )}
          </button>

          <div className="min-w-0 flex-1 pt-1">
            <div className="flex items-start justify-between gap-2">
              <p
                className={`text-base font-semibold leading-snug ${
                  done ? "text-muted line-through" : "text-ink"
                }`}
              >
                {task.title}
              </p>

              {/* Mobile: single clean overflow button; Desktop: inline action icons */}
              <button
                type="button"
                onClick={() => setActionsOpen((open) => !open)}
                className="-mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink sm:hidden"
                aria-label="Task actions"
                aria-expanded={actionsOpen}
              >
                <MoreHorizontal size={18} aria-hidden="true" />
              </button>

              <div className="hidden shrink-0 items-center gap-0.5 sm:flex">
                <TaskActionButtons
                  alarmSet={task.alarmSet}
                  readOnly={readOnly}
                  isFirst={isFirst}
                  isLast={isLast}
                  onAlarm={onAlarm}
                  onMove={onMove}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
            </div>

            {/* Metadata line: never squeezed */}
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted">
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${PILLAR_BADGE_CLASSES[task.pillar]}`}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: PILLAR_COLORS[task.pillar] }}
                  aria-hidden="true"
                />
                {pillar?.label ?? task.pillar}
              </span>

              <span className="whitespace-nowrap rounded bg-sidebar px-2 py-0.5 font-semibold text-ink">
                {task.points} pts
              </span>

              {missingTime ? (
                <button
                  type="button"
                  onClick={onEdit}
                  disabled={readOnly}
                  className="flex items-center gap-1 whitespace-nowrap rounded font-medium text-accent hover:underline disabled:no-underline"
                >
                  <CalendarPlus size={13} aria-hidden="true" />
                  Add time
                </button>
              ) : (
                <span
                  className={`whitespace-nowrap tabular-nums ${
                    invalid ? "font-medium text-accent" : ""
                  }`}
                >
                  {task.startTime}–{task.until}
                  {invalid ? " · check times" : ""}
                </span>
              )}

              {task.alarmSet && (
                <span className="flex items-center gap-1 whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                  <Bell size={13} aria-hidden="true" />
                  Alarm
                </span>
              )}

              {subtasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSubtasksOpen((open) => !open)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-sidebar px-2 py-0.5 text-xs font-medium text-ink hover:bg-hover"
                  aria-expanded={subtasksOpen}
                >
                  {subtasksOpen ? (
                    <ChevronDown size={13} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={13} aria-hidden="true" />
                  )}
                  <ListChecks size={13} aria-hidden="true" />
                  <span>
                    {completedSubtasks}/{subtasks.length}
                  </span>
                  {totalSubPoints > 0 && (
                    <span className="text-muted">
                      · {earnedSubPoints}/{totalSubPoints} sub-pts
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Status segmented bar + Add subtask */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div
                role="radiogroup"
                aria-label={`Status for ${task.title}`}
                className="inline-flex rounded-lg border border-line bg-sidebar p-0.5"
              >
                {TASK_STATUSES.map((status) => {
                  const active = task.status === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={readOnly}
                      onClick={() => onStatus(status)}
                      className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        active
                          ? STATUS_SEGMENT_STYLES[status]
                          : "border-transparent text-muted hover:text-ink"
                      }`}
                    >
                      {TASK_STATUS_LABELS[status]}
                    </button>
                  );
                })}
              </div>

              {!readOnly && onFocus && (
                <button
                  type="button"
                  onClick={onFocus}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-hover"
                >
                  <Play size={12} className="text-accent" aria-hidden="true" />
                  Focus
                </button>
              )}

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setSubtasksOpen(true);
                    setAddingSubtask(true);
                  }}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:bg-hover hover:text-ink"
                >
                  <Plus size={13} aria-hidden="true" />
                  Subtask
                </button>
              )}
            </div>

            {/* Mobile expandable actions bar */}
            {actionsOpen && (
              <div className="mt-2.5 flex items-center gap-1 border-t border-line/70 pt-2 sm:hidden">
                <TaskActionButtons
                  alarmSet={task.alarmSet}
                  readOnly={readOnly}
                  isFirst={isFirst}
                  isLast={isLast}
                  onAlarm={onAlarm}
                  onMove={onMove}
                  onEdit={() => {
                    setActionsOpen(false);
                    onEdit();
                  }}
                  onDelete={onDelete}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {(subtasksOpen && subtasks.length > 0) || addingSubtask ? (
        <div className="border-t border-line/70 bg-sidebar/30 px-4 py-3 pl-12 sm:pl-16">
          {subtasks.length > 0 && (
            <ul className="space-y-2">
              {subtasks.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2.5 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={item.done}
                    disabled={readOnly}
                    onChange={() => void onToggleSubtask(item.id)}
                    aria-label={`Mark subtask ${item.text} ${item.done ? "not done" : "done"}`}
                    className="size-4.5 shrink-0 cursor-pointer accent-[var(--color-accent)] disabled:cursor-not-allowed"
                  />
                  <span
                    className={`min-w-0 flex-1 ${
                      item.done ? "text-muted line-through" : "text-ink"
                    }`}
                  >
                    {item.text}
                  </span>
                  {item.points !== undefined && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-sidebar px-2 py-0.5 text-xs font-medium text-muted tabular-nums">
                      +{item.points} pts
                    </span>
                  )}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => void onRemoveSubtask(item.id)}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent"
                      aria-label={`Remove subtask ${item.text}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {addingSubtask && !readOnly && (
            <InlineSubtaskForm
              onAdd={async (text, points) => {
                await onAddSubtask(text, points);
                setAddingSubtask(false);
              }}
              onCancel={() => setAddingSubtask(false)}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

function TaskActionButtons({
  alarmSet,
  readOnly,
  isFirst,
  isLast,
  onAlarm,
  onMove,
  onEdit,
  onDelete,
}: {
  alarmSet: boolean;
  readOnly: boolean;
  isFirst: boolean;
  isLast: boolean;
  onAlarm: () => void;
  onMove: (delta: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onAlarm}
        disabled={readOnly}
        className={`grid size-9 place-items-center rounded-lg hover:bg-hover disabled:cursor-not-allowed ${
          alarmSet ? "text-emerald-600 dark:text-emerald-400" : "text-muted"
        }`}
        aria-label={alarmSet ? "Turn alarm off" : "Set alarm"}
        title={alarmSet ? "Alarm set" : "Set alarm"}
      >
        {alarmSet ? (
          <Bell size={16} aria-hidden="true" />
        ) : (
          <BellOff size={16} aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={() => onMove(-1)}
        disabled={readOnly || isFirst}
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Move task up"
      >
        <ArrowUp size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onMove(1)}
        disabled={readOnly || isLast}
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Move task down"
      >
        <ArrowDown size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        disabled={readOnly}
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Edit task"
      >
        <Pencil size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={readOnly}
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Delete task"
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </>
  );
}

function InlineSubtaskForm({
  onAdd,
  onCancel,
}: {
  onAdd: (text: string, points?: number) => Promise<void>;
  onCancel: () => void;
}) {
  const [text, setText] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const cleaned = text.trim();
    if (!cleaned) {
      return;
    }
    const parsedPoints = pointsText.trim()
      ? Number(pointsText.trim())
      : undefined;
    if (
      parsedPoints !== undefined &&
      (!Number.isFinite(parsedPoints) || parsedPoints <= 0)
    ) {
      setError("Sub-points must be a positive number.");
      return;
    }
    setSaving(true);
    try {
      await onAdd(cleaned, parsedPoints);
      setText("");
      setPointsText("");
    } catch {
      setError("Could not add subtask.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Add a subtask or sub-point..."
          maxLength={200}
          autoFocus
          className="h-9 min-w-[10rem] flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
        />
        <input
          type="number"
          min={1}
          max={100}
          step="any"
          value={pointsText}
          onChange={(event) => setPointsText(event.target.value)}
          placeholder="Sub-pts"
          aria-label="Optional sub-points"
          className="h-9 w-20 rounded-lg border border-line bg-surface px-2 text-xs tabular-nums focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || text.trim().length === 0}
          className="h-9 rounded-lg bg-accent px-3 text-xs font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Adding..." : "Add"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-lg px-2 text-xs text-muted hover:bg-hover hover:text-ink"
        >
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-accent">
          {error}
        </p>
      )}
    </form>
  );
}

function TaskForm({
  pillars,
  initial,
  requireTimes,
  onSubmit,
  onCancel,
}: {
  pillars: readonly PillarSetting[];
  initial?: TodayTask;
  requireTimes: boolean;
  onSubmit: (input: CreateTaskInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [pillar, setPillar] = useState<TodayTask["pillar"]>(
    initial?.pillar ?? pillars[0]?.key ?? "career",
  );
  const [points, setPoints] = useState<TodayTask["points"]>(
    initial?.points ?? 8,
  );
  const [startTime, setStartTime] = useState(initial?.startTime ?? "");
  const [until, setUntil] = useState(initial?.until ?? "");
  const [alarmSet, setAlarmSet] = useState(initial?.alarmSet ?? false);
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>(
    initial?.subtasks ?? [],
  );
  const [newSubText, setNewSubText] = useState("");
  const [newSubPoints, setNewSubPoints] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const prefix = useId();

  function addDraftSubtask() {
    const cleaned = newSubText.trim();
    if (!cleaned) {
      return;
    }
    const parsed = newSubPoints.trim() ? Number(newSubPoints.trim()) : undefined;
    if (parsed !== undefined && (!Number.isFinite(parsed) || parsed <= 0)) {
      setError("Sub-points must be a positive number.");
      return;
    }
    setError(null);
    setSubtasks((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        text: cleaned,
        done: false,
        ...(parsed !== undefined ? { points: parsed } : {}),
      },
    ]);
    setNewSubText("");
    setNewSubPoints("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (title.trim().length === 0) {
      setError("Give the task a title.");
      return;
    }
    if (requireTimes && (!startTime || !until)) {
      setError("Today’s tasks need a start time and an end time.");
      return;
    }
    if ((startTime && !until) || (!startTime && until)) {
      setError("Set both a start and an end time.");
      return;
    }
    if (startTime && until) {
      const start = parseTimeToMinutes(startTime);
      const end = parseTimeToMinutes(until);
      if (start === null || end === null || end <= start) {
        setError("The end time must be after the start time.");
        return;
      }
    }

    let finalSubtasks = subtasks;
    const pendingSubText = newSubText.trim();
    if (pendingSubText.length > 0) {
      const parsed = newSubPoints.trim()
        ? Number(newSubPoints.trim())
        : undefined;
      if (parsed !== undefined && (!Number.isFinite(parsed) || parsed <= 0)) {
        setError("Sub-points must be a positive number.");
        return;
      }
      finalSubtasks = [
        ...subtasks,
        {
          id: crypto.randomUUID(),
          text: pendingSubText,
          done: false,
          ...(parsed !== undefined ? { points: parsed } : {}),
        },
      ];
    }

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        pillar,
        points,
        ...(startTime ? { startTime } : {}),
        ...(until ? { until } : {}),
        alarmSet,
        ...(finalSubtasks.length > 0 || initial?.subtasks !== undefined
          ? { subtasks: finalSubtasks }
          : {}),
      });
    } catch {
      setError("Could not save the task.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
          {initial ? (
            <>
              <Pencil size={13} aria-hidden="true" /> Edit task
            </>
          ) : (
            <>
              <Check size={13} aria-hidden="true" /> New task
            </>
          )}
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
          Task
        </label>
        <input
          id={`${prefix}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What exactly will you finish?"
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
            onChange={(event) =>
              setPillar(event.target.value as TodayTask["pillar"])
            }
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
            htmlFor={`${prefix}-points`}
            className="block text-xs font-medium text-muted"
          >
            Weight
          </label>
          <select
            id={`${prefix}-points`}
            value={points}
            onChange={(event) =>
              setPoints(Number(event.target.value) as TodayTask["points"])
            }
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          >
            {TASK_POINTS.map((value) => {
              const weight = POINT_WEIGHTS.find(
                (entry) => entry.points === value,
              );
              return (
                <option key={value} value={value}>
                  {value} pts · {weight?.label ?? ""}
                </option>
              );
            })}
          </select>
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor={`${prefix}-start`}
            className="block text-xs font-medium text-muted"
          >
            Start
          </label>
          <input
            id={`${prefix}-start`}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor={`${prefix}-until`}
            className="block text-xs font-medium text-muted"
          >
            Until
          </label>
          <input
            id={`${prefix}-until`}
            type="time"
            value={until}
            onChange={(event) => setUntil(event.target.value)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {/* Subtasks builder inside task form */}
      <div className="space-y-2 rounded-lg border border-line bg-surface/60 p-3">
        <p className="text-xs font-medium text-muted">
          Subtasks & sub-points (optional)
        </p>
        {subtasks.length > 0 && (
          <ul className="space-y-1.5">
            {subtasks.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 text-xs"
              >
                <span className="min-w-0 flex-1 truncate">{item.text}</span>
                {item.points !== undefined && (
                  <span className="rounded bg-sidebar px-1.5 py-0.5 text-[11px] text-muted tabular-nums">
                    +{item.points} pts
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setSubtasks((prev) =>
                      prev.filter((entry) => entry.id !== item.id),
                    )
                  }
                  className="grid size-6 place-items-center rounded text-muted hover:bg-hover hover:text-accent"
                  aria-label={`Remove ${item.text}`}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={newSubText}
            onChange={(event) => setNewSubText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addDraftSubtask();
              }
            }}
            placeholder="Subtask step..."
            maxLength={200}
            className="h-9 min-w-[10rem] flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
          />
          <input
            type="number"
            min={1}
            max={100}
            step="any"
            value={newSubPoints}
            onChange={(event) => setNewSubPoints(event.target.value)}
            placeholder="Sub-pts"
            aria-label="Optional sub-points"
            className="h-9 w-20 rounded-lg border border-line bg-surface px-2 text-xs tabular-nums focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={addDraftSubtask}
            disabled={newSubText.trim().length === 0}
            className="h-9 rounded-lg border border-line bg-card px-2.5 text-xs font-medium hover:bg-hover disabled:opacity-50"
          >
            Add step
          </button>
        </div>
      </div>

      <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={alarmSet}
          onChange={(event) => setAlarmSet(event.target.checked)}
          className="size-4 accent-[var(--color-accent)]"
        />
        Alarm clock set
      </label>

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
          {initial ? "Save changes" : "Add task"}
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
