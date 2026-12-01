import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useCachedQuery } from "../hooks/useCachedQuery";
import { useClock } from "../hooks/useClock";
import { useSettings } from "../hooks/useSettings";
import { DEFAULT_PILLAR_SETTINGS, type TaskStatus } from "../lib/config";
import { browserTimeZone, todayInTimeZone } from "../lib/dates";
import { PrimaryGoalCard } from "../components/goals/PrimaryGoalCard";
import { DeadlinesPanel } from "../components/goals/DeadlinesPanel";
import { ExperimentsBoard } from "../components/goals/ExperimentsBoard";

export default function Goals() {
  const { data: settings } = useSettings();
  const now = useClock();
  const timezone = settings?.timezone ?? browserTimeZone();
  const today = todayInTimeZone(timezone, now);
  const { data: bundle, isLive } = useCachedQuery(api.goals.goalsBundle, {});
  const readOnly = !isLive;

  const setGoal = useMutation(api.primaryGoal.set);

  const addDeadline = useMutation(
    api.goals.addDeadline,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.goals.goalsBundle, {});
    if (current === undefined) {
      return;
    }
    const tempId = `optimistic-${crypto.randomUUID()}` as Id<"deadlines">;
    store.setQuery(api.goals.goalsBundle, {}, {
      ...current,
      deadlines: [
        ...current.deadlines,
        {
          _id: tempId,
          _creationTime: Date.now(),
          userId: current.userId,
          title: args.title.trim(),
          pillar: args.pillar,
          dueDate: args.dueDate,
          importance: args.importance,
          urgency: args.urgency,
          done: false,
          ...(args.milestones ? { milestones: args.milestones } : {}),
        },
      ],
    });
  });

  const addMilestone = useMutation(api.goals.addMilestone);
  const toggleMilestone = useMutation(api.goals.toggleMilestone);
  const setMilestoneStatus = useMutation(
    api.goals.setMilestoneStatus,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.goals.goalsBundle, {});
    if (current === undefined) {
      return;
    }
    store.setQuery(api.goals.goalsBundle, {}, {
      ...current,
      deadlines: current.deadlines.map((row) =>
        row._id === args.id
          ? {
              ...row,
              milestones: (row.milestones ?? []).map((m) =>
                m.id === args.milestoneId
                  ? { ...m, status: args.status, done: args.status === "done" }
                  : m,
              ),
            }
          : row,
      ),
    });
  });
  const removeMilestone = useMutation(api.goals.removeMilestone);

  const toggleDeadline = useMutation(
    api.goals.toggleDeadlineDone,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.goals.goalsBundle, {});
    if (current === undefined) {
      return;
    }
    store.setQuery(api.goals.goalsBundle, {}, {
      ...current,
      deadlines: current.deadlines.map((row) =>
        row._id === args.id ? { ...row, done: !row.done } : row,
      ),
    });
  });

  const removeDeadline = useMutation(
    api.goals.removeDeadline,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.goals.goalsBundle, {});
    if (current === undefined) {
      return;
    }
    store.setQuery(api.goals.goalsBundle, {}, {
      ...current,
      deadlines: current.deadlines.filter((row) => row._id !== args.id),
    });
  });

  const addExperiment = useMutation(
    api.goals.addExperiment,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.goals.goalsBundle, {});
    if (current === undefined) {
      return;
    }
    const tempId = `optimistic-${crypto.randomUUID()}` as Id<"experiments">;
    store.setQuery(api.goals.goalsBundle, {}, {
      ...current,
      experiments: [
        ...current.experiments,
        {
          _id: tempId,
          _creationTime: Date.now(),
          userId: current.userId,
          kind: args.kind,
          text: args.text.trim(),
        },
      ],
    });
  });

  const removeExperiment = useMutation(
    api.goals.removeExperiment,
  ).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.goals.goalsBundle, {});
    if (current === undefined) {
      return;
    }
    store.setQuery(api.goals.goalsBundle, {}, {
      ...current,
      experiments: current.experiments.filter((row) => row._id !== args.id),
    });
  });

  if (bundle === undefined) {
    return <GoalsSkeleton />;
  }

  const pillars = bundle.settings?.pillars ?? DEFAULT_PILLAR_SETTINGS;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <header className="border-b border-line pb-5">
        <h1 className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-4xl">
          Goals
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          Primary goal, secondary goals with milestones and what works.
        </p>
      </header>

      <PrimaryGoalCard
        key={bundle.primaryGoal?._id ?? "empty"}
        goal={bundle.primaryGoal}
        today={today}
        timezone={timezone}
        now={now}
        readOnly={readOnly}
        onSave={(draft) => setGoal(draft)}
      />

      <DeadlinesPanel
        deadlines={bundle.deadlines}
        pillars={pillars}
        today={today}
        readOnly={readOnly}
        onAdd={(input) => addDeadline(input)}
        onToggle={(id) => toggleDeadline({ id })}
        onRemove={(id) => removeDeadline({ id })}
        onAddMilestone={(id, text) =>
          addMilestone({ id, milestoneId: crypto.randomUUID(), text })
        }
        onToggleMilestone={(id, milestoneId) =>
          toggleMilestone({ id, milestoneId })
        }
        onSetMilestoneStatus={(id, milestoneId, status: TaskStatus) =>
          setMilestoneStatus({ id, milestoneId, status })
        }
        onRemoveMilestone={(id, milestoneId) =>
          removeMilestone({ id, milestoneId })
        }
      />

      <ExperimentsBoard
        experiments={bundle.experiments}
        readOnly={readOnly}
        onAdd={(kind, text) => addExperiment({ kind, text })}
        onRemove={(id) => removeExperiment({ id })}
      />
    </div>
  );
}

function GoalsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="h-8 w-32 animate-pulse rounded-lg bg-sidebar" />
      <div className="h-64 animate-pulse rounded-xl bg-sidebar" />
      <div className="h-56 animate-pulse rounded-xl bg-sidebar" />
      <div className="h-48 animate-pulse rounded-xl bg-sidebar" />
    </div>
  );
}
