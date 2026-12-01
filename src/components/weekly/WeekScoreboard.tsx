import { useEffect, useState } from "react";
import { BarChart3, Target, Trophy } from "lucide-react";
import {
  PILLAR_COLORS,
  POINTS_PER_DAY,
  POINTS_PER_WEEK,
  WEEKDAY_LABELS,
  type PillarSetting,
} from "../../lib/config";
import {
  dayScore,
  isWin,
  pillarBreakdown,
  weekPercentage,
  weekScore,
} from "../../lib/scoring";
import type { TodayTask } from "../../lib/viewTypes";

export function WeekScoreboard({
  days,
  tasks,
  pillars,
  readOnly,
  onSaveTarget,
}: {
  days: readonly string[];
  tasks: readonly TodayTask[];
  pillars: readonly PillarSetting[];
  readOnly: boolean;
  onSaveTarget: (
    key: PillarSetting["key"],
    dailyTarget: number,
  ) => Promise<unknown>;
}) {
  const scoringDays = days.slice(0, 6);
  const scores = scoringDays.map((date) =>
    dayScore(tasks.filter((task) => task.date === date)),
  );
  const total = weekScore(scores);
  const percentage = weekPercentage(total);
  const win = isWin(total);
  const breakdown = pillarBreakdown(tasks, pillars);

  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
            <Trophy size={17} aria-hidden="true" />
            Scoreboard
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Monday through Saturday. Sunday never scores.
          </p>
        </div>
        <div className="flex items-baseline gap-2 text-[14px] tabular-nums">
          <span
            className={`font-semibold ${
              win
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-muted"
            }`}
          >
            {win ? "Win" : "Loss"}
          </span>
          <span className="text-muted" aria-hidden="true">·</span>
          <span className="font-semibold text-ink">{percentage}%</span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-3xl font-bold tracking-tight tabular-nums text-ink">
          {total}
          <span className="font-sans text-[15px] font-medium text-muted">
            {" "}
            / {POINTS_PER_WEEK}
          </span>
        </p>
        <p className="text-[13px] text-muted">61 pts wins</p>
      </div>

      <div className="mt-5">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-muted">
          <BarChart3 size={14} aria-hidden="true" />
          Six-day ceiling
        </h3>
        <div className="mt-2.5 grid grid-cols-6 gap-2">
          {scores.map((score, index) => {
            const date = scoringDays[index];
            const height =
              score === 0 ? 0 : Math.max(6, (score / POINTS_PER_DAY) * 100);
            return (
              <div key={date} className="text-center">
                <div className="flex h-20 items-end justify-center rounded-lg bg-sidebar/60 p-1">
                  <div
                    className="w-full rounded-sm bg-accent transition-[height] duration-300"
                    style={{ height: `${height}%` }}
                    role="img"
                    aria-label={`${WEEKDAY_LABELS[index]} ${score} of ${POINTS_PER_DAY} points`}
                  />
                </div>
                <p className="mt-1.5 text-[12px] font-medium text-muted">
                  {WEEKDAY_LABELS[index]}
                </p>
                <p className="text-[13px] font-semibold tabular-nums text-ink">
                  {score}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-muted">
          <Target size={14} aria-hidden="true" />
          Pillar balance
        </h3>
        <div className="mt-3 space-y-3.5">
          {breakdown.map((entry) => {
            const dailyTarget =
              pillars.find((pillar) => pillar.key === entry.key)?.dailyTarget ??
              entry.target;
            return (
              <PillarMeter
                key={entry.key}
                label={entry.label}
                keyName={entry.key}
                earned={entry.earned}
                dailyTarget={dailyTarget}
                readOnly={readOnly}
                onSave={(value) => onSaveTarget(entry.key, value)}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PillarMeter({
  label,
  keyName,
  earned,
  dailyTarget,
  readOnly,
  onSave,
}: {
  label: string;
  keyName: PillarSetting["key"];
  earned: number;
  dailyTarget: number;
  readOnly: boolean;
  onSave: (dailyTarget: number) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState(String(dailyTarget));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(String(dailyTarget));
  }, [dailyTarget]);

  const weeklyTarget = dailyTarget * 6;
  const percent =
    weeklyTarget <= 0
      ? 0
      : Math.min(100, Math.round((earned / weeklyTarget) * 100));

  async function commit() {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(dailyTarget));
      return;
    }
    const next = Math.min(20, Math.max(0, Math.round(parsed * 10) / 10));
    if (next === dailyTarget) {
      setDraft(String(dailyTarget));
      return;
    }
    setSaving(true);
    try {
      await onSave(next);
    } catch {
      setDraft(String(dailyTarget));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: PILLAR_COLORS[keyName] }}
            aria-hidden="true"
          />
          {label}
        </span>
        <label className="flex items-center gap-1 text-[11px] text-muted">
          <span className="sr-only">{label} daily target</span>
          <input
            type="number"
            min={0}
            max={20}
            step={0.5}
            value={draft}
            disabled={readOnly || saving}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => void commit()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
            className="h-8 w-14 rounded-md border border-line bg-card px-1.5 text-right text-xs tabular-nums focus:border-accent focus:outline-none disabled:opacity-60"
          />
          <span>/ day</span>
        </label>
      </div>
      <p className="mt-2 text-lg font-semibold tabular-nums">
        {earned}
        <span className="text-xs font-medium text-muted"> / {weeklyTarget}</span>
      </p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sidebar">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${percent}%`, backgroundColor: PILLAR_COLORS[keyName] }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-muted">
        Weekly target: daily × 6
      </p>
    </div>
  );
}
