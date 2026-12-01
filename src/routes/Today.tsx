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
  formatTime12h,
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

  const setSubtaskStatusMutation = useMutation(
    api.tasks.setSubtaskStatus,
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
                  ? { ...item, status: args.status, done: args.status === "done" }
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
    setSubtaskStatus: (id, subtaskId, status: TaskStatus) =>
      setSubtaskStatusMutation({ id, date, subtaskId, status }),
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
    <div className="space-y-8">
      <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-4xl">
            Today
          </h1>
          <p className="text-[15px] text-muted tabular-nums">
            {formatDateShort(date)} {date.slice(0, 4)}
          </p>
        </div>
        {focusMinutesToday > 0 && (
          <p className="text-[13px] font-medium text-muted tabular-nums">
            Focused today: <span className="text-ink">{focusMinutesToday}m</span>
          </p>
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
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent/25 bg-pastel-coral px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-accent">
              <Pin size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ink">
                {bundle.todayLock.title}
              </p>
              <p className="text-[13px] text-muted tabular-nums">
                Locked in last night ·{" "}
                {bundle.todayLock.startTime
                  ? formatTime12h(bundle.todayLock.startTime)
                  : "No time set"}{" "}
                ·{" "}
                {bundle.todayLock.points} pts ·{" "}
                {bundle.todayLock.alarmSet ? "Alarm set" : "No alarm"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void scheduleLock({ today: date })}
            disabled={readOnly}
            className="min-h-10 shrink-0 rounded-lg bg-accent px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Schedule into Today
          </button>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0 space-y-6">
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
        </div>

        <aside className="min-w-0 space-y-5">
          {sunday ? (
            <section className="rounded-xl border border-line bg-card p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                <CalendarRange size={17} aria-hidden="true" />
                Rest &amp; review
              </h2>
              <p className="text-[15px] text-muted">
                Sunday scores nothing. Review the week, record the shortcoming,
                and set up Monday.
              </p>
              <Link
                to="/weekly"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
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
            onAddPriority={(text) =>
              addPriority({ weekStart: weekStart(date), text })
            }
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
        </aside>
      </div>

      <p className="flex items-center justify-center gap-1.5 pt-2 text-[13px] text-muted">
        <Sparkles size={13} aria-hidden="true" />
        Scores update the moment a task is done.
      </p>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="space-y-8">
      <div className="h-12 w-40 animate-pulse rounded bg-sidebar" />
      <div className="h-px bg-line" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="h-72 animate-pulse rounded bg-sidebar/70" />
        <div className="h-72 animate-pulse rounded bg-sidebar/70" />
      </div>
    </div>
  );
}
