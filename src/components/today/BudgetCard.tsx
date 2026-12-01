import { AlertTriangle } from "lucide-react";
import {
  PILLAR_COLORS,
  POINTS_PER_DAY,
  type PillarSetting,
} from "../../lib/config";
import {
  dayScore,
  isOverPlanned,
  pillarBreakdown,
  plannedPoints,
} from "../../lib/scoring";
import type { TodayTask } from "../../lib/viewTypes";

export function BudgetCard({
  tasks,
  pillars,
}: {
  tasks: readonly TodayTask[];
  pillars: readonly PillarSetting[];
}) {
  const score = dayScore(tasks);
  const planned = plannedPoints(tasks);
  const overPlanned = isOverPlanned(tasks);
  const breakdown = pillarBreakdown(tasks, pillars);

  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Daily 20-point budget</h2>
          <p className="mt-0.5 text-xs text-muted">
            Done tasks only. The day caps at 20.
          </p>
        </div>
        <p className="text-2xl font-semibold tabular-nums">
          {score}
          <span className="text-base font-normal text-muted"> / 20</span>
        </p>
      </div>

      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-sidebar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={POINTS_PER_DAY}
        aria-valuenow={score}
        aria-label="Points earned today"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-200"
          style={{ width: `${(score / POINTS_PER_DAY) * 100}%` }}
        />
      </div>

      <div className="mt-5 space-y-3">
        {breakdown.map((pillar) => (
          <div key={pillar.key}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: PILLAR_COLORS[pillar.key] }}
                  aria-hidden="true"
                />
                {pillar.label}
              </span>
              <span className="text-muted tabular-nums">
                {pillar.earned} / {pillar.target}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sidebar">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${pillar.target === 0 ? 0 : Math.min(100, (pillar.earned / pillar.target) * 100)}%`,
                  backgroundColor: PILLAR_COLORS[pillar.key],
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {overPlanned && (
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {planned} points are planned; only 20 can count today.
        </p>
      )}
    </section>
  );
}
