import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useMutation } from "convex/react";
import { Copy, LoaderCircle } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useCachedQuery } from "../hooks/useCachedQuery";
import { useClock } from "../hooks/useClock";
import { useSettings } from "../hooks/useSettings";
import {
  addDays,
  browserTimeZone,
  formatDateShort,
  isDateString,
  nextWeekStart,
  todayInTimeZone,
  weekStart,
} from "../lib/dates";
import {
  DEFAULT_PILLAR_SETTINGS,
  WEEKDAY_LABELS,
  type PillarSetting,
  type TaskStatus,
} from "../lib/config";
import { dayScore, isWin, weekPercentage, weekScore } from "../lib/scoring";
import type {
  CreateTaskInput,
  TaskActions,
  TodayTask,
  UpdateTaskInput,
} from "../lib/viewTypes";
import { TaskSection } from "../components/today/TaskSection";
import { WeekNavigator } from "../components/weekly/WeekNavigator";
import { WeekScoreboard } from "../components/weekly/WeekScoreboard";
import { SundayFlow } from "../components/weekly/SundayFlow";
import { ReviewLog } from "../components/weekly/ReviewLog";

export default function Weekly() {
  const { data: settings } = useSettings();
  const now = useClock();
  const timezone = settings?.timezone ?? browserTimeZone();
  const today = todayInTimeZone(timezone, now);
  const currentWeek = weekStart(today);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("week");
  const viewedWeek =
    requested !== null && isDateString(requested)
      ? weekStart(requested)
      : currentWeek;

  const { data: bundle, isLive } = useCachedQuery(api.weekly.weekBundle, {
    weekStartDate: viewedWeek,
  });
  const { data: log } = useCachedQuery(api.weekly.reviewLog);
  const readOnly = !isLive;

  const [activeDate, setActiveDate] = useState(today);
  useEffect(() => {
    setActiveDate((current) => {
      const end = addDays(viewedWeek, 6);
      if (current >= viewedWeek && current <= end) {
        return current;
      }
      if (today >= viewedWeek && today <= end) {
        return today;
      }
      return viewedWeek;
    });
  }, [viewedWeek, today]);

  const actions = useWeekTaskActions(viewedWeek, activeDate);
  const cloneMutation = useMutation(api.weekly.cloneLastWeek);
  const saveReviewMutation = useMutation(api.weekly.saveReview);
  const deleteReviewMutation = useMutation(api.weekly.deleteReview);
  const addPriority = useMutation(api.weeklyPriorities.add);
  const togglePriority = useMutation(api.weeklyPriorities.toggle);
  const removePriority = useMutation(api.weeklyPriorities.remove);
  const updateSettings = useMutation(api.settings.update);

  const [cloneBusy, setCloneBusy] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);

  function openWeek(week: string) {
    const params = new URLSearchParams(searchParams);
    if (week === currentWeek) {
      params.delete("week");
    } else {
      params.set("week", week);
    }
    setSearchParams(params);
  }

  function openReview(week: string) {
    setActiveDate(addDays(week, 6));
    openWeek(week);
  }

  async function cloneIntoViewedWeek() {
    setCloneBusy(true);
    setCloneError(null);
    try {
      await cloneMutation({ weekStartDate: viewedWeek });
    } catch (caught) {
      setCloneError(
        caught instanceof Error ? caught.message : "Could not clone the week.",
      );
    } finally {
      setCloneBusy(false);
    }
  }

  async function saveTarget(
    key: PillarSetting["key"],
    dailyTarget: number,
  ) {
    const pillars = (bundle?.settings?.pillars ?? DEFAULT_PILLAR_SETTINGS).map(
      (pillar) => (pillar.key === key ? { ...pillar, dailyTarget } : pillar),
    );
    await updateSettings({ pillars });
  }

  const label =
    viewedWeek < currentWeek
      ? "Past week"
      : viewedWeek > currentWeek
        ? "Upcoming week"
        : "This week";

  const weekPoints = weekScore(
    (bundle?.days ?? []).slice(0, 6).map((date) =>
      dayScore((bundle?.tasks ?? []).filter((task) => task.date === date)),
    ),
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-4xl">
            Weekly
          </h1>
          <p className="mt-1 text-[15px] text-muted">
            The six-day grid, scoreboard and Sunday review.
          </p>
        </div>
        <WeekNavigator
          weekStartDate={viewedWeek}
          label={label}
          onPrevious={() => openWeek(addDays(viewedWeek, -7))}
          onCurrent={() => openWeek(currentWeek)}
          onNext={() => openWeek(addDays(viewedWeek, 7))}
        />
      </header>

      {bundle === undefined ? (
        <WeeklySkeleton />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="min-w-0 space-y-6">
            <WeekDayTabs
              days={bundle.days}
              tasks={bundle.tasks}
              activeDate={activeDate}
              onSelect={setActiveDate}
            />

            {activeDate === addDays(viewedWeek, 6) ? (
              <SundayFlow
                weekStartDate={viewedWeek}
                points={weekPoints}
                percentage={weekPercentage(weekPoints)}
                win={isWin(weekPoints)}
                review={bundle.review}
                nextWeekPriorities={bundle.nextWeekPriorities}
                hasTasks={bundle.tasks.length > 0}
                readOnly={readOnly}
                onSaveReview={({ shortcoming, rootReason }) =>
                  saveReviewMutation({
                    weekStartDate: viewedWeek,
                    shortcoming,
                    rootReason,
                  })
                }
                onDeleteReview={() =>
                  deleteReviewMutation({ weekStartDate: viewedWeek })
                }
                onCloneNextWeek={() => {
                  const target = nextWeekStart(viewedWeek);
                  return cloneMutation({ weekStartDate: target }).then(
                    (count) => count ?? 0,
                  );
                }}
                onAddPriority={(text) =>
                  addPriority({ weekStart: nextWeekStart(viewedWeek), text })
                }
                onTogglePriority={(id) => togglePriority({ id })}
                onRemovePriority={(id) => removePriority({ id })}
              />
            ) : (
              <TaskSection
                tasks={bundle.tasks.filter((task) => task.date === activeDate)}
                pillars={bundle.settings?.pillars ?? DEFAULT_PILLAR_SETTINGS}
                readOnly={readOnly}
                actions={actions}
                title={`${formatDateShort(activeDate)} tasks`}
                description="Start and end times are optional here. Tasks without them show a needs-time hint."
                emptyText="Nothing planned for this day."
                requireTimes={false}
              />
            )}

            {bundle.tasks.length === 0 && (
              <section className="rounded-xl border border-dashed border-line bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-semibold text-ink">
                      This week is empty
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      Copy last week’s plan, then adjust it. Times and weights stay.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void cloneIntoViewedWeek()}
                    disabled={readOnly || cloneBusy}
                    className="flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {cloneBusy ? (
                      <LoaderCircle
                        size={15}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy size={15} aria-hidden="true" />
                    )}
                    Clone last week
                  </button>
                </div>
                {cloneError !== null && (
                  <p role="alert" className="mt-2 text-[13px] text-accent">
                    {cloneError}
                  </p>
                )}
              </section>
            )}
          </div>

          <aside className="min-w-0 space-y-5">
            <WeekScoreboard
              days={bundle.days}
              tasks={bundle.tasks}
              pillars={bundle.settings?.pillars ?? DEFAULT_PILLAR_SETTINGS}
              readOnly={readOnly}
              onSaveTarget={saveTarget}
            />

            <ReviewLog
              entries={log ?? []}
              readOnly={readOnly}
              onOpenWeek={(week) => openWeek(week)}
              onOpenReview={(week) => openReview(week)}
              onDeleteReview={(week) =>
                deleteReviewMutation({ weekStartDate: week })
              }
            />
          </aside>
        </div>
      )}
    </div>
  );
}

function WeekDayTabs({
  days,
  tasks,
  activeDate,
  onSelect,
}: {
  days: readonly string[];
  tasks: readonly TodayTask[];
  activeDate: string;
  onSelect: (date: string) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Days of the week"
      className="grid grid-cols-7 gap-1 rounded-xl border border-line bg-card p-1.5"
    >
      {days.map((date, index) => {
        const sunday = index === 6;
        const score = sunday
          ? 0
          : dayScore(tasks.filter((task) => task.date === date));
        const active = activeDate === date;
        return (
          <button
            key={date}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(date)}
            className={`rounded-lg px-1 py-2 text-center transition-colors ${
              active
                ? "bg-pastel-coral text-accent"
                : "text-muted hover:bg-hover/60 hover:text-ink"
            }`}
          >
            <span className="block text-[12px] font-medium">
              {WEEKDAY_LABELS[index]}
            </span>
            <span
              className={`mt-0.5 block text-[15px] font-semibold tabular-nums ${
                active ? "text-accent" : "text-ink"
              }`}
            >
              {date.slice(8, 10)}
            </span>
            <span
              className={`mt-0.5 block text-[12px] tabular-nums ${
                active ? "font-semibold text-accent" : "text-muted"
              }`}
            >
              {sunday ? "Review" : `${score} pts`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function useWeekTaskActions(
  weekStartDate: string,
  date: string,
): TaskActions {
  const createMutation = useMutation(api.tasks.create).withOptimisticUpdate(
    (store, args) => {
      const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
      if (current === undefined) {
        return;
      }
      const dayTasks = current.tasks.filter((task) => task.date === args.date);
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
        order: dayTasks.length,
        focusSeconds: 0,
        ...(args.startTime ? { startTime: args.startTime } : {}),
        ...(args.until ? { until: args.until } : {}),
        ...(args.subtasks ? { subtasks: args.subtasks } : {}),
      };
      store.setQuery(
        api.weekly.weekBundle,
        { weekStartDate },
        { ...current, tasks: [...current.tasks, temp] },
      );
    },
  );

  const updateMutation = useMutation(api.tasks.update);

  const removeMutation = useMutation(api.tasks.remove).withOptimisticUpdate(
    (store, args) => {
      const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
      if (current === undefined) {
        return;
      }
      store.setQuery(
        api.weekly.weekBundle,
        { weekStartDate },
        {
          ...current,
          tasks: current.tasks.filter((task) => task._id !== args.id),
        },
      );
    },
  );

  const toggleDoneMutation = useMutation(
    api.tasks.toggleDone,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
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
      },
    );
  });

  const setStatusMutation = useMutation(
    api.tasks.setStatus,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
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
      },
    );
  });

  const toggleAlarmMutation = useMutation(
    api.tasks.toggleAlarm,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
        ...current,
        tasks: current.tasks.map((task) =>
          task._id === args.id ? { ...task, alarmSet: !task.alarmSet } : task,
        ),
      },
    );
  });

  const reorderMutation = useMutation(api.tasks.reorder).withOptimisticUpdate(
    (store, args) => {
      const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
      if (current === undefined) {
        return;
      }
      const order = new Map(args.orderedIds.map((id, index) => [id, index]));
      store.setQuery(
        api.weekly.weekBundle,
        { weekStartDate },
        {
          ...current,
          tasks: current.tasks.map((task) =>
            order.has(task._id)
              ? { ...task, order: order.get(task._id) ?? task.order }
              : task,
          ),
        },
      );
    },
  );

  const addSubtaskMutation = useMutation(
    api.tasks.addSubtask,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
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
                    ...(args.points !== undefined
                      ? { points: args.points }
                      : {}),
                  },
                ],
              }
            : task,
        ),
      },
    );
  });

  const toggleSubtaskMutation = useMutation(
    api.tasks.toggleSubtask,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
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
      },
    );
  });

  const setSubtaskStatusMutation = useMutation(
    api.tasks.setSubtaskStatus,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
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
      },
    );
  });

  const removeSubtaskMutation = useMutation(
    api.tasks.removeSubtask,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.weekly.weekBundle, { weekStartDate });
    if (current === undefined) {
      return;
    }
    store.setQuery(
      api.weekly.weekBundle,
      { weekStartDate },
      {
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
      },
    );
  });

  return {
    create: (input: CreateTaskInput) =>
      createMutation({ ...input, date }),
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
}

function WeeklySkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-48 animate-pulse rounded-xl bg-hover" />
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={index}
            className="h-16 animate-pulse rounded-lg bg-hover"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-hover" />
    </div>
  );
}
