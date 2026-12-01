import { ArrowUpRight, BookOpenCheck, Pencil, Trash2 } from "lucide-react";
import { formatWeekRange } from "../../lib/dates";
import type { ReviewLogEntry } from "../../lib/viewTypes";

export function ReviewLog({
  entries,
  readOnly,
  onOpenWeek,
  onOpenReview,
  onDeleteReview,
}: {
  entries: readonly ReviewLogEntry[];
  readOnly: boolean;
  onOpenWeek: (weekStartDate: string) => void;
  onOpenReview: (weekStartDate: string) => void;
  onDeleteReview: (weekStartDate: string) => Promise<unknown>;
}) {
  return (
    <section className="rounded-xl border border-line bg-card">
      <div className="flex items-center gap-2 border-b border-line px-5 py-4">
        <BookOpenCheck size={16} aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold">Performance review log</h2>
          <p className="mt-0.5 text-xs text-muted">
            One row per week with tasks or a written review. Newest first.
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">
          No weeks recorded yet. Finish a week or write a review on Sunday.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {entries.map((entry) => {
            const hasReview =
              entry.shortcoming.trim() !== "" || entry.rootReason.trim() !== "";
            return (
              <li key={entry.weekStart} className="px-5 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenWeek(entry.weekStart)}
                    className="group flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-semibold group-hover:text-accent">
                        {formatWeekRange(entry.weekStart)}
                        <ArrowUpRight
                          size={13}
                          className="text-muted group-hover:text-accent"
                          aria-hidden="true"
                        />
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {entry.shortcoming.trim() === ""
                          ? hasReview
                            ? entry.rootReason
                            : "No review written."
                          : entry.shortcoming}
                      </p>
                      {entry.rootReason.trim() !== "" &&
                        entry.shortcoming.trim() !== "" && (
                          <p className="mt-0.5 text-[11px] text-muted">
                            Root reason: {entry.rootReason}
                          </p>
                        )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums">
                        {entry.points}
                        <span className="text-xs font-medium text-muted">
                          {" "}
                          / 120
                        </span>
                      </span>
                      <span className="rounded-full bg-sidebar px-2 py-0.5 text-[11px] font-medium tabular-nums">
                        {entry.percentage}%
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          entry.win
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-sidebar text-muted"
                        }`}
                      >
                        {entry.win ? "Win" : "Loss"}
                      </span>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenReview(entry.weekStart)}
                      aria-label={`Edit review for ${formatWeekRange(entry.weekStart)}`}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    {hasReview && (
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete the review for ${formatWeekRange(entry.weekStart)}? Tasks are kept.`,
                            )
                          ) {
                            void onDeleteReview(entry.weekStart).catch(
                              () => undefined,
                            );
                          }
                        }}
                        aria-label={`Delete review for ${formatWeekRange(entry.weekStart)}`}
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
