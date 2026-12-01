import { useId } from "react";

export function Logo({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const id = useId();
  const arcId = `${id}-arc`;

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        className="size-7 shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={arcId} x1="8" y1="6" x2="24" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>

        {/* Subtle timer track */}
        <circle
          cx="16"
          cy="14"
          r="8.25"
          className="stroke-line"
          strokeWidth="2.5"
        />

        {/* Active 270° sky-to-blue focus timer arc */}
        <path
          d="M16 5.75A8.25 8.25 0 1 1 7.75 14"
          stroke={`url(#${arcId})`}
          strokeWidth="2.75"
          strokeLinecap="round"
        />

        {/* Mind spark node */}
        <circle cx="7.75" cy="14" r="2.1" fill="#F59E0B" />

        {/* Todo checkmark */}
        <path
          d="M12.3 14.3L14.9 16.9L19.9 11.4"
          stroke="#10B981"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Journal entry underline */}
        <line
          x1="9.5"
          y1="26.5"
          x2="22.5"
          y2="26.5"
          className="stroke-muted"
          strokeOpacity="0.65"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      {!compact && (
        <span className="font-display text-lg font-bold tracking-[-0.03em] text-ink">
          BRAIN
        </span>
      )}
    </span>
  );
}
