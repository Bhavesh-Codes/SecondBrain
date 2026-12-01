import { Check, CircleDot } from "lucide-react";
import type { TaskStatus } from "../lib/config";

export const NEXT_TASK_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: "in_progress",
  in_progress: "done",
  done: "not_started",
};

export function resolveItemStatus(item: {
  done: boolean;
  status?: TaskStatus;
}): TaskStatus {
  if (item.status !== undefined) {
    return item.status;
  }
  return item.done ? "done" : "not_started";
}

/**
 * Shared 3-state status square: empty (not started), amber dot (in progress),
 * and green checkmark (done).
 */
export function StatusBox({
  status,
  size = "md",
}: {
  status: TaskStatus;
  size?: "sm" | "md";
}) {
  const boxClass = size === "sm" ? "size-5 rounded" : "size-6 rounded-md";
  const checkSize = size === "sm" ? 13 : 15;
  const dotSize = size === "sm" ? 11 : 13;

  if (status === "done") {
    return (
      <span
        className={`check-pop grid ${boxClass} place-items-center bg-emerald-600 text-white`}
      >
        <Check size={checkSize} strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }

  if (status === "in_progress") {
    return (
      <span
        className={`check-pop grid ${boxClass} place-items-center border-2 border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400`}
      >
        <CircleDot size={dotSize} strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={`${boxClass} border-2 border-muted/50 bg-card`}
    />
  );
}
