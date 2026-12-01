import { useEffect, useRef, useState } from "react";

/**
 * Press-and-hold destructive button using asymmetric linear/ease-out clip-path
 * timing so accidental taps never delete data.
 */
export function HoldToConfirmButton({
  onConfirm,
  disabled = false,
  holdMs = 1100,
  className = "",
  overlayClassName = "bg-accent/20",
  ariaLabel,
  title,
  children,
}: {
  onConfirm: () => void | Promise<unknown>;
  disabled?: boolean;
  holdMs?: number;
  className?: string;
  overlayClassName?: string;
  ariaLabel?: string;
  title?: string;
  children: React.ReactNode;
}) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  function cancelHold() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  }

  function startHold() {
    if (disabled || holding) return;
    completedRef.current = false;
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      completedRef.current = true;
      setHolding(false);
      void onConfirm();
    }, holdMs);
  }

  useEffect(() => cancelHold, []);

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      title={title ?? "Hold to confirm"}
      onPointerDown={(event) => {
        if (event.button !== 0 && event.pointerType === "mouse") return;
        event.currentTarget.setPointerCapture(event.pointerId);
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onLostPointerCapture={cancelHold}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
          event.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      className={`relative overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${overlayClassName}`}
        style={{
          clipPath: holding ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
          transition: holding
            ? `clip-path ${holdMs}ms linear`
            : "clip-path 200ms var(--ease-out)",
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
    </button>
  );
}
