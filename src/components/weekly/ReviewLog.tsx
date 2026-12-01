import { ArrowUpRight, BookOpenCheck, Pencil, Trash2 } from "lucide-react";
import { formatWeekRange } from "../../lib/dates";
import type { ReviewLogEntry } from "../../lib/viewTypes";
import { HoldToConfirmButton } from "../HoldToConfirmButton";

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
        <BookOpenCheck size={17} aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            Review log
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Past weeks. Click any week to open it.
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="px-5 py-8 text-center text-[14px] text-muted">
          No weeks recorded yet. Finish a week or write a review on Sunday.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {entries.map((entry) => {
            const hasReview =
              entry.shortcoming.trim() !== "" || entry.rootReason.trim() !== "";
            return (
              <li key={entry.weekStart} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenWeek(entry.weekStart)}
                    className="group min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="flex items-center gap-1 text-[14px] font-semibold text-ink group-hover:text-accent">
                        {formatWeekRange(entry.weekStart)}
                        <ArrowUpRight
                          size={13}
                          className="text-muted group-hover:text-accent"
                          aria-hidden="true"
                        />
                      </p>
                      <div className="flex items-baseline gap-1.5 text-[13px] tabular-nums">
                        <span className="font-semibold text-ink">
                          {entry.points}/120
                        </span>
                        <span
                          className={`font-semibold ${
                            entry.win
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-muted"
                          }`}
                        >
                          {entry.win ? "Win" : "Loss"}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[13px] text-muted">
                      {entry.shortcoming.trim() === ""
                        ? hasReview
                          ? entry.rootReason
                          : "No review written."
                        : entry.shortcoming}
                    </p>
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
                      <HoldToConfirmButton
                        disabled={readOnly}
                        onConfirm={() =>
                          void onDeleteReview(entry.weekStart).catch(
                            () => undefined,
                          )
                        }
                        ariaLabel={`Hold to delete review for ${formatWeekRange(entry.weekStart)}`}
                        title="Hold to delete review"
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </HoldToConfirmButton>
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
