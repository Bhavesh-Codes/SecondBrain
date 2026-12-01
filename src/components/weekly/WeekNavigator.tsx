import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatWeekRange } from "../../lib/dates";

export function WeekNavigator({
  weekStartDate,
  label,
  onPrevious,
  onCurrent,
  onNext,
}: {
  weekStartDate: string;
  label: "Past week" | "This week" | "Upcoming week";
  onPrevious: () => void;
  onCurrent: () => void;
  onNext: () => void;
}) {
  return (
    <section className="rounded-xl border border-line bg-card px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar text-muted">
            <CalendarDays size={17} aria-hidden="true" />
          </span>
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
              {formatWeekRange(weekStartDate)}
              <span className="text-xs font-medium text-muted">
                {addDays(weekStartDate, 6).slice(0, 4)}
              </span>
            </p>
            <p className="text-[11px] font-medium text-muted">{label}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevious}
            aria-label="Previous week"
            className="grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-hover hover:text-ink"
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onCurrent}
            className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold hover:bg-hover"
          >
            Current
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next week"
            className="grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-hover hover:text-ink"
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
