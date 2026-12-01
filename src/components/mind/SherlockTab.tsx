import { useId, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { PROBLEM_STATUSES, type ProblemStatus } from "../../lib/config";
import type { ProblemItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

type StatusFilter = "all" | ProblemStatus;

const STATUS_LABELS: Record<ProblemStatus, string> = {
  open: "Open",
  testing_fix: "Testing Fix",
  resolved: "Resolved",
};

const STATUS_STYLES: Record<ProblemStatus, string> = {
  open: "bg-card text-ink shadow-xs border-line",
  testing_fix:
    "bg-amber-500/15 text-amber-700 border-amber-500/35 dark:text-amber-300",
  resolved:
    "bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-300",
};

const SOURCE_LABELS: Record<ProblemItem["source"], string | null> = {
  manual: null,
  drop: "From Data Drop",
  messup: "From Mess Up",
};

export interface ProblemDraft {
  issue: string;
  trigger: string;
  underlyingNeed: string;
  dailyPattern: boolean;
  emotionalImpact: number;
  longTermHarm: string;
  solution: string;
}

export function SherlockTab({
  problems,
  selectedProblemId,
  readOnly,
  onAdd,
  onUpdate,
  onRemove,
  onPromote,
}: {
  problems: readonly ProblemItem[];
  selectedProblemId: string | null;
  readOnly: boolean;
  onAdd: (draft: ProblemDraft) => Promise<unknown>;
  onUpdate: (
    id: Id<"problems">,
    patch: Partial<ProblemDraft> & {
      practical?: boolean;
      appliesLongTerm?: boolean;
      longTermSatisfaction?: boolean;
      status?: ProblemStatus;
    },
  ) => Promise<unknown>;
  onRemove: (id: Id<"problems">) => Promise<unknown>;
  onPromote: (id: Id<"problems">) => Promise<unknown>;
}) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [adding, setAdding] = useState(false);

  const visible =
    filter === "all"
      ? problems
      : problems.filter((item) => item.status === filter);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Sherlock problem solving
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Trace triggers and underlying needs, score solutions 0–3, and promote fixes to daily rules.
            </p>
          </div>
          {!readOnly && !adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Plus size={16} aria-hidden="true" />
              New case
            </button>
          )}
        </div>

        {adding && (
          <div className="mt-4 border-t border-line pt-4">
            <ProblemForm
              onSubmit={async (draft) => {
                await onAdd(draft);
                setAdding(false);
              }}
              onCancel={() => setAdding(false)}
            />
          </div>
        )}

        <div
          role="tablist"
          aria-label="Filter Sherlock cases by status"
          className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3"
        >
          {(["all", ...PROBLEM_STATUSES] as const).map((entry) => {
            const count =
              entry === "all"
                ? problems.length
                : problems.filter((row) => row.status === entry).length;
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
                {entry === "all" ? "All" : STATUS_LABELS[entry]}
                <span className="ml-1.5 tabular-nums opacity-75">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {visible.length === 0 ? (
        <section className="rounded-xl border border-line bg-card px-5 py-10 text-center">
          <p className="text-sm text-muted">
            {problems.length === 0
              ? "No Sherlock cases yet. Add one directly, investigate a Data Drop, or use When You Mess Up."
              : "No cases match this status filter."}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {visible.map((problem) => (
            <ProblemCard
              key={problem._id}
              problem={problem}
              highlighted={problem._id === selectedProblemId}
              readOnly={readOnly}
              onUpdate={(patch) => onUpdate(problem._id, patch)}
              onRemove={() => onRemove(problem._id)}
              onPromote={() => onPromote(problem._id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProblemCard({
  problem,
  highlighted,
  readOnly,
  onUpdate,
  onRemove,
  onPromote,
}: {
  problem: ProblemItem;
  highlighted: boolean;
  readOnly: boolean;
  onUpdate: (
    patch: Partial<ProblemDraft> & {
      practical?: boolean;
      appliesLongTerm?: boolean;
      longTermSatisfaction?: boolean;
      status?: ProblemStatus;
    },
  ) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  onPromote: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [promoteError, setPromoteError] = useState<string | null>(null);
  const [promoting, setPromoting] = useState(false);

  const basicsScore =
    Number(problem.practical) +
    Number(problem.appliesLongTerm) +
    Number(problem.longTermSatisfaction);
  const sourceLabel = SOURCE_LABELS[problem.source];
  const promoted = problem.promotedRuleId !== undefined;

  async function handlePromote() {
    setPromoteError(null);
    setPromoting(true);
    try {
      await onPromote();
    } catch (caught) {
      setPromoteError(
        caught instanceof Error
          ? caught.message
          : "Write a concrete solution first.",
      );
    } finally {
      setPromoting(false);
    }
  }

  return (
    <article
      className={`rounded-xl border bg-card p-5 ${
        highlighted ? "border-accent ring-1 ring-accent/30" : "border-line"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {sourceLabel && (
              <span className="rounded-full bg-sidebar px-2 py-0.5 text-[11px] font-medium text-muted">
                {sourceLabel}
              </span>
            )}
            <span className="rounded-full bg-sidebar px-2 py-0.5 text-[11px] font-semibold text-ink tabular-nums">
              Basics {basicsScore}/3
            </span>
            {problem.dailyPattern && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Daily pattern
              </span>
            )}
            {problem.emotionalImpact > 0 && (
              <span className="text-[11px] text-muted tabular-nums">
                Impact {problem.emotionalImpact}%
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-semibold leading-snug">
            {problem.issue}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setEditing((open) => !open)}
            disabled={readOnly}
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:opacity-30"
            aria-label="Edit case"
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void onRemove()}
            disabled={readOnly}
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:opacity-30"
            aria-label="Delete case"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="mt-4 border-t border-line pt-4">
          <ProblemForm
            initial={problem}
            onSubmit={async (draft) => {
              await onUpdate(draft);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <>
          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
            {problem.trigger && (
              <Detail label="Trigger" value={problem.trigger} />
            )}
            {problem.underlyingNeed && (
              <Detail label="Underlying need" value={problem.underlyingNeed} />
            )}
            {problem.longTermHarm && (
              <Detail label="Long-term harm" value={problem.longTermHarm} />
            )}
            {problem.solution && (
              <Detail label="Concrete solution" value={problem.solution} />
            )}
          </dl>

          {/* Three Basics checkboxes */}
          <div className="mt-4 grid gap-2 rounded-lg border border-line bg-surface/60 p-3 sm:grid-cols-3">
            {[
              {
                key: "practical" as const,
                label: "Practical starting tomorrow",
                checked: problem.practical,
              },
              {
                key: "appliesLongTerm" as const,
                label: "Applies long-term",
                checked: problem.appliesLongTerm,
              },
              {
                key: "longTermSatisfaction" as const,
                label: "Long-term satisfaction",
                checked: problem.longTermSatisfaction,
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center gap-2 text-xs font-medium"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  disabled={readOnly}
                  onChange={() =>
                    void onUpdate({ [item.key]: !item.checked })
                  }
                  className="size-4 shrink-0 accent-[var(--color-accent)] disabled:cursor-not-allowed"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="radiogroup"
              aria-label={`Status for ${problem.issue}`}
              className="inline-flex rounded-lg border border-line bg-sidebar p-0.5"
            >
              {PROBLEM_STATUSES.map((status) => {
                const active = problem.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={readOnly}
                    onClick={() => void onUpdate({ status })}
                    className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                      active
                        ? STATUS_STYLES[status]
                        : "border-transparent text-muted hover:text-ink"
                    }`}
                  >
                    {STATUS_LABELS[status]}
                  </button>
                );
              })}
            </div>

            {promoted ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Check size={13} aria-hidden="true" />
                Promoted to Read Everyday
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handlePromote()}
                disabled={readOnly || promoting || !problem.solution.trim()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles size={13} className="text-amber-500" aria-hidden="true" />
                Promote to Daily Rule
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {promoteError && (
            <p role="alert" className="mt-2 text-xs text-accent">
              {promoteError}
            </p>
          )}
        </>
      )}
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-sidebar/50 px-3 py-2">
      <dt className="text-[11px] font-semibold text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}

function ProblemForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: ProblemItem;
  onSubmit: (draft: ProblemDraft) => Promise<void>;
  onCancel: () => void;
}) {
  const [issue, setIssue] = useState(initial?.issue ?? "");
  const [trigger, setTrigger] = useState(initial?.trigger ?? "");
  const [underlyingNeed, setUnderlyingNeed] = useState(
    initial?.underlyingNeed ?? "",
  );
  const [dailyPattern, setDailyPattern] = useState(
    initial?.dailyPattern ?? false,
  );
  const [emotionalImpact, setEmotionalImpact] = useState(
    initial?.emotionalImpact ?? 0,
  );
  const [longTermHarm, setLongTermHarm] = useState(
    initial?.longTermHarm ?? "",
  );
  const [solution, setSolution] = useState(initial?.solution ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const prefix = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (issue.trim().length === 0) {
      setError("Describe the problem.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        issue: issue.trim(),
        trigger: trigger.trim(),
        underlyingNeed: underlyingNeed.trim(),
        dailyPattern,
        emotionalImpact: Math.max(0, Math.min(100, emotionalImpact)),
        longTermHarm: longTermHarm.trim(),
        solution: solution.trim(),
      });
    } catch {
      setError("Could not save the case.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
          {initial ? "Edit case" : "New Sherlock case"}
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
        <label htmlFor={`${prefix}-issue`} className="block text-xs font-medium text-muted">
          Problem
        </label>
        <input
          id={`${prefix}-issue`}
          value={issue}
          onChange={(event) => setIssue(event.target.value)}
          placeholder="What happened or keeps happening?"
          maxLength={1000}
          autoFocus
          className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-trigger`} className="block text-xs font-medium text-muted">
            Trigger
          </label>
          <input
            id={`${prefix}-trigger`}
            value={trigger}
            onChange={(event) => setTrigger(event.target.value)}
            placeholder="What preceded it?"
            maxLength={1000}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-need`} className="block text-xs font-medium text-muted">
            Underlying need
          </label>
          <input
            id={`${prefix}-need`}
            value={underlyingNeed}
            onChange={(event) => setUnderlyingNeed(event.target.value)}
            placeholder="What was your brain trying to get?"
            maxLength={1000}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-impact`} className="block text-xs font-medium text-muted">
            Emotional impact ({emotionalImpact}%)
          </label>
          <input
            id={`${prefix}-impact`}
            type="range"
            min={0}
            max={100}
            value={emotionalImpact}
            onChange={(event) => setEmotionalImpact(Number(event.target.value))}
            className="h-10 w-full accent-[var(--color-accent)]"
          />
        </div>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 pt-4 text-xs font-medium">
          <input
            type="checkbox"
            checked={dailyPattern}
            onChange={(event) => setDailyPattern(event.target.checked)}
            className="size-4 accent-[var(--color-accent)]"
          />
          Recurring daily pattern
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-harm`} className="block text-xs font-medium text-muted">
            Long-term harm
          </label>
          <input
            id={`${prefix}-harm`}
            value={longTermHarm}
            onChange={(event) => setLongTermHarm(event.target.value)}
            placeholder="What does this cost over 90 days?"
            maxLength={1000}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-solution`} className="block text-xs font-medium text-muted">
            Concrete solution
          </label>
          <input
            id={`${prefix}-solution`}
            value={solution}
            onChange={(event) => setSolution(event.target.value)}
            placeholder="Specific rule or environmental fix"
            maxLength={1000}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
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
          {saving ? "Saving..." : initial ? "Save changes" : "Create case"}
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
