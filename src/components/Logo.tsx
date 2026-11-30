import { Brain } from "lucide-react";

export function Logo({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={`flex items-center gap-2.5 select-none ${className}`}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-white">
        <Brain size={18} strokeWidth={2.25} aria-hidden="true" />
      </span>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-[0.18em] text-ink">
          BRAIN
        </span>
      )}
    </span>
  );
}
