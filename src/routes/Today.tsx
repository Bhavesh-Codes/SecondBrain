import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useMutation } from "convex/react";
import {
  ArrowRight,
  CalendarRange,
  Pin,
  Sparkles,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useCachedQuery } from "../hooks/useCachedQuery";
import { useClock } from "../hooks/useClock";
import { useSettings } from "../hooks/useSettings";
import {
  browserTimeZone,
  formatDateShort,
  isSunday,
  nextScoringDay,
  todayInTimeZone,
  weekStart,
} from "../lib/dates";
import {
  DEFAULT_PILLAR_SETTINGS,
  type TaskStatus,
} from "../lib/config";
import type {
  CreateTaskInput,
  TaskActions,
  TodayTask,
  UpdateTaskInput,
} from "../lib/viewTypes";
import { BudgetCard } from "../components/today/BudgetCard";
import { TaskSection } from "../components/today/TaskSection";
import {
  HourSubtraction,
  SideBuckets,
} from "../components/today/SupportPanels";
import { NightlyClose } from "../components/today/NightlyClose";
import { FocusTimer } from "../components/today/FocusTimer";
import { WelcomeCard } from "../components/today/WelcomeCard";

export default function Today() {
  const { data: settings } = useSettings();
  const now = useClock();
  const timezone = settings?.timezone ?? browserTimeZone();
  const date = todayInTimeZone(timezone, now);
  const { data: bundle, isLive } = useCachedQuery(api.today.todayBundle, {
    date,
  });
  const readOnly = !isLive;

  const createMutation = useMutation(api.tasks.create).withOptimisticUpdate(
    (store, args) => {
      const current = store.getQuery(api.today.todayBundle, {
        date: args.date,
      });
      if (current === undefined) {
        return;
      }
      const tempId = `optimistic-${crypto.randomUUID()}` as Id<"tasks">;
      const temp: TodayTask = {
        _id: tempId,
        _creationTime: Date.now(),
        userId: current.userId,
        date: args.date,
        title: args.title.trim(),
        pillar: args.pillar,
        points: args.points,
        alarmSet: args.alarmSet,
        status: "not_started",
        order: current.tasks.length,
        focusSeconds: 0,
        ...(args.startTime ? { startTime: args.startTime } : {}),
        ...(args.until ? { until: args.until } : {}),
        ...(args.subtasks ? { subtasks: args.subtasks } : {}),
      };
      store.setQuery(api.today.todayBundle, { date: args.date }, {
        ...current,
        tasks: [...current.tasks, temp],
      });
    },
  );

  const updateMutation = useMutation(api.tasks.update);
  const removeMutation = useMutation(api.tasks.remove).withOptimisticUpdate(
    (store, args) => {
      const current = store.getQuery(api.today.todayBundle, {
        date: args.date,
      });
      if (current === undefined) {
        return;
      }
      store.setQuery(api.today.todayBundle, { date: args.date }, {
        ...current,
        tasks: current.tasks.filter((task) => task._id !== args.id),
      });
    },
  );

  const toggleDoneMutation = useMutation(
    api.tasks.toggleDone,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.today.todayBundle, { date: args.date });
    if (current === undefined) {
      return;
    }
    store.setQuery(api.today.todayBundle, { date: args.date }, {
      ...current,
      tasks: current.tasks.map((task) => {
        if (task._id !== args.id) {
          return task;
        }
        const done = task.status !== "done";
        const status: TaskStatus = done ? "done" : "not_started";
        return {
          ...task,
          status,
          completedAt: done ? Date.now() : undefined,
        };
      }),
    });
  });

  const setStatusMutation = useMutation(
    api.tasks.setStatus,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.today.todayBundle, { date: args.date });
    if (current === undefined) {
      return;
    }
    store.setQuery(api.today.todayBundle, { date: args.date }, {
      ...current,
      tasks: current.tasks.map((task) =>
        task._id === args.id
          ? {
              ...task,
              status: args.status,
              completedAt: args.status === "done" ? Date.now() : undefined,
            }
          : task,
      ),
    });
  });

  const toggleAlarmMutation = useMutation(
    api.tasks.toggleAlarm,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.today.todayBundle, { date: args.date });
    if (current === undefined) {
      return;
    }
    store.setQuery(api.today.todayBundle, { date: args.date }, {
      ...current,
      tasks: current.tasks.map((task) =>
        task._id === args.id ? { ...task, alarmSet: !task.alarmSet } : task,
      ),
    });
  });

  const reorderMutation = useMutation(api.tasks.reorder).withOptimisticUpdate(
    (store, args) => {
      const current = store.getQuery(api.today.todayBundle, {
        date: args.date,
      });
      if (current === undefined) {
        return;
      }
      const byId = new Map(current.tasks.map((task) => [task._id, task]));
      const next: TodayTask[] = [];
      for (const id of args.orderedIds) {
        const task = byId.get(id);
        if (task === undefined) {
          return;
        }
        next.push({ ...task, order: next.length });
      }
      store.setQuery(api.today.todayBundle, { date: args.date }, {
        ...current,
        tasks: next,
      });
    },
  );

  const addSubtaskMutation = useMutation(
    api.tasks.addSubtask,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.today.todayBundle, { date: args.date });
    if (current === undefined) {
      return;
    }
    store.setQuery(api.today.todayBundle, { date: args.date }, {
      ...current,
      tasks: current.tasks.map((task) =>
        task._id === args.id
          ? {
              ...task,
              subtasks: [
                ...(task.subtasks ?? []),
                {
                  id: args.subtaskId,
                  text: args.text.trim(),
                  done: false,
                  ...(args.points !== undefined ? { points: args.points } : {}),
                },
              ],
            }
          : task,
      ),
    });
  });

  const toggleSubtaskMutation = useMutation(
    api.tasks.toggleSubtask,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.today.todayBundle, { date: args.date });
    if (current === undefined) {
      return;
    }
    store.setQuery(api.today.todayBundle, { date: args.date }, {
      ...current,
      tasks: current.tasks.map((task) =>
        task._id === args.id
          ? {
              ...task,
              subtasks: (task.subtasks ?? []).map((item) =>
                item.id === args.subtaskId
                  ? { ...item, done: !item.done }
                  : item,
              ),
            }
          : task,
      ),
    });
  });

  const removeSubtaskMutation = useMutation(
    api.tasks.removeSubtask,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.today.todayBundle, { date: args.date });
    if (current === undefined) {
      return;
    }
    store.setQuery(api.today.todayBundle, { date: args.date }, {
      ...current,
      tasks: current.tasks.map((task) =>
        task._id === args.id
          ? {
              ...task,
              subtasks: (task.subtasks ?? []).filter(
                (item) => item.id !== args.subtaskId,
              ),
            }
          : task,
      ),
    });
  });

  const setFreeHours = useMutation(api.dayPlans.setFreeHours);
  const setLock = useMutation(api.tomorrowLocks.set);
  const clearLock = useMutation(api.tomorrowLocks.clear);
  const scheduleLock = useMutation(api.tomorrowLocks.scheduleIntoToday);
  const expirePast = useMutation(api.tomorrowLocks.expirePast);
  const addPriority = useMutation(api.weeklyPriorities.add);
  const togglePriority = useMutation(api.weeklyPriorities.toggle);
  const removePriority = useMutation(api.weeklyPriorities.remove);
  const addErrand = useMutation(api.errands.add);
  const toggleErrand = useMutation(api.errands.toggle);
  const removeErrand = useMutation(api.errands.remove);
  const updateSettings = useMutation(api.settings.update);
  const loadTemplate = useMutation(api.data.loadTemplate);
  const startFocus = useMutation(api.focus.start);
  const pauseFocus = useMutation(api.focus.pause);
  const resumeFocus = useMutation(api.focus.resume);
  const completeFocus = useMutation(api.focus.complete);
  const cancelFocus = useMutation(api.focus.cancel);

  const [focusTaskId, setFocusTaskId] = useState<Id<"tasks"> | null>(null);
  const focusSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isLive) {
      void expirePast({ today: date }).catch(() => undefined);
    }
  }, [date, expirePast, isLive]);

  const actions: TaskActions = {
    create: (input: CreateTaskInput) => createMutation({ ...input, date }),
    update: (input: UpdateTaskInput) => updateMutation(input),
    remove: (id) => removeMutation({ id, date }),
    toggleDone: (id) => toggleDoneMutation({ id, date }),
    setStatus: (id, status: TaskStatus) =>
      setStatusMutation({ id, status, date }),
    toggleAlarm: (id) => toggleAlarmMutation({ id, date }),
    reorder: (orderedIds) => reorderMutation({ date, orderedIds }),
    addSubtask: (id, text, points) =>
      addSubtaskMutation({
        id,
        date,
        subtaskId: crypto.randomUUID(),
        text,
        ...(points !== undefined ? { points } : {}),
      }),
    toggleSubtask: (id, subtaskId) =>
      toggleSubtaskMutation({ id, date, subtaskId }),
    removeSubtask: (id, subtaskId) =>
      removeSubtaskMutation({ id, date, subtaskId }),
  };

  const saveLock = useCallback(
    async (input: {
      targetDate: string;
      title: string;
      startTime: string;
      alarmSet: boolean;
    }) => {
      await setLock(input);
    },
    [setLock],
  );

  const clearNightlyLock = useCallback(
    async (targetDate: string) => {
      await clearLock({ targetDate });
    },
    [clearLock],
  );

  if (bundle === undefined) {
    return <TodaySkeleton />;
  }

  const pillars = bundle.settings?.pillars ?? DEFAULT_PILLAR_SETTINGS;
  const sunday = isSunday(date);
  const targetDate = nextScoringDay(date);

  const focusMinutesToday = Math.floor(bundle.todayFocusSeconds / 60);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
          <p className="mt-0.5 text-sm text-muted">
            {formatDateShort(date)} {date.slice(0, 4)}
          </p>
        </div>
        {focusMinutesToday > 0 && (
          <span className="rounded-full bg-sidebar px-3 py-1 text-xs font-medium text-muted tabular-nums">
            Focused today: {focusMinutesToday}m
          </span>
        )}
      </header>

      {bundle.settings !== null && !bundle.settings.onboardingDone && (
        <WelcomeCard
          readOnly={readOnly}
          onStartBlank={() => updateSettings({ onboardingDone: true })}
          onLoadTemplate={() => loadTemplate({ today: date })}
        />
      )}

      {bundle.todayLock !== null && (
        <section className="rounded-xl border border-accent/30 bg-accent-soft px-5 py-4 dark:bg-accent/10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-accent shadow-sm">
              <Pin size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-wide text-accent uppercase">
                Locked in last night
              </p>
              <p className="truncate text-sm font-semibold">
                {bundle.todayLock.title}
              </p>
              <p className="text-xs text-muted">
                {bundle.todayLock.startTime ?? "No time set"} ·{" "}
                {bundle.todayLock.points} pts ·{" "}
                {bundle.todayLock.alarmSet ? "Alarm set" : "No alarm"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void scheduleLock({ today: date })}
              disabled={readOnly}
              className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Schedule into Today
            </button>
          </div>
        </section>
      )}

      <TaskSection
        tasks={bundle.tasks}
        pillars={pillars}
        readOnly={readOnly}
        actions={actions}
        onFocus={(taskId) => {
          setFocusTaskId(taskId);
          focusSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        }}
      />

      {(bundle.activeFocus !== null || focusTaskId !== null) && (
        <div ref={focusSectionRef}>
          <FocusTimer
            activeSession={bundle.activeFocus}
            latestCompletedId={bundle.latestCompletedFocus?._id ?? null}
            todayFocusSeconds={bundle.todayFocusSeconds}
            tasks={bundle.tasks}
            selectedTaskId={focusTaskId}
            readOnly={readOnly}
            onStart={(plannedMinutes, taskId) =>
              startFocus({ plannedMinutes, taskId })
            }
            onPause={(id) => pauseFocus({ id })}
            onResume={(id) => resumeFocus({ id })}
            onComplete={async (id) => {
              await completeFocus({ id });
              setFocusTaskId(null);
            }}
            onCancel={async (id) => {
              await cancelFocus({ id });
              setFocusTaskId(null);
            }}
            onDismiss={() => setFocusTaskId(null)}
          />
        </div>
      )}

      {sunday ? (
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarRange size={16} aria-hidden="true" />
            Rest &amp; review
          </h2>
          <p className="mt-1 text-sm text-muted">
            Sunday scores nothing. Review the week, record the shortcoming, and
            set up Monday.
          </p>
          <Link
            to="/weekly"
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white"
          >
            Open the Sunday review
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <BudgetCard tasks={bundle.tasks} pillars={pillars} />
      )}

      <HourSubtraction
        tasks={bundle.tasks}
        freeHours={bundle.dayPlan?.freeHours ?? 0}
        readOnly={readOnly}
        onSave={(freeHours) => setFreeHours({ date, freeHours })}
      />

      <SideBuckets
        priorities={bundle.weeklyPriorities}
        errands={bundle.errands}
        readOnly={readOnly}
        onAddPriority={(text) => addPriority({ weekStart: weekStart(date), text })}
        onTogglePriority={(id) => togglePriority({ id })}
        onRemovePriority={(id) => removePriority({ id })}
        onAddErrand={(text) => addErrand({ text })}
        onToggleErrand={(id) => toggleErrand({ id })}
        onRemoveErrand={(id) => removeErrand({ id })}
      />

      <NightlyClose
        targetDate={targetDate}
        lock={bundle.tomorrowLock}
        readOnly={readOnly}
        now={now}
        timezone={timezone}
        onSave={saveLock}
        onClear={() => clearNightlyLock(targetDate)}
      />

      <p className="flex items-center justify-center gap-1.5 pb-2 text-[11px] text-muted">
        <Sparkles size={12} aria-hidden="true" />
        Scores update the moment a task is done.
      </p>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="h-8 w-28 animate-pulse rounded-md bg-hover" />
      <div className="h-32 animate-pulse rounded-xl bg-hover" />
      <div className="h-48 animate-pulse rounded-xl bg-hover" />
      <div className="h-64 animate-pulse rounded-xl bg-hover" />
    </div>
  );
}
