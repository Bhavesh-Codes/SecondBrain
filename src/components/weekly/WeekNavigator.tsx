import { ChevronLeft, ChevronRight } from "lucide-react";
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
    <div className="flex flex-wrap items-center gap-4">
      <div className="text-left sm:text-right">
        <p className="text-[15px] font-semibold text-ink tabular-nums">
          {formatWeekRange(weekStartDate)}{" "}
          <span className="font-normal text-muted">
            {addDays(weekStartDate, 6).slice(0, 4)}
          </span>
        </p>
        <p className="text-[13px] text-muted">{label}</p>
      </div>

      <div className="inline-flex items-center rounded-md border border-line bg-card">
        <button
          type="button"
          onClick={onPrevious}
          aria-label="Previous week"
          className="grid size-9 place-items-center border-r border-line text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onCurrent}
          className="min-h-9 px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-hover"
        >
          Current
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next week"
          className="grid size-9 place-items-center border-l border-line text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
