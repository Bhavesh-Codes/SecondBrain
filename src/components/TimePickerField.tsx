import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { Clock3, Keyboard, X } from "lucide-react";
import { formatTime12h, parseTimeToMinutes } from "../lib/dates";

type DialMode = "hour" | "minute";
type Period = "AM" | "PM";

function split24h(value: string): { hour12: number; minute: number; period: Period } {
  const total = parseTimeToMinutes(value);
  if (total === null) {
    return { hour12: 9, minute: 0, period: "AM" };
  }
  const hour24 = Math.floor(total / 60);
  const minute = total % 60;
  const period: Period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour12, minute, period };
}

function to24hString(hour12: number, minute: number, period: Period): string {
  const normalized12 = hour12 % 12;
  const hour24 = period === "PM" ? normalized12 + 12 : normalized12;
  return `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

const DIAL_SIZE = 240;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 88;
const HOUR_MARKS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

export function TimePickerField({
  id,
  value,
  onChange,
  disabled = false,
  allowClear = false,
  placeholder = "Set time",
  label,
  defaultOpenHour,
}: {
  id?: string;
  value: string;
  onChange: (next24h: string) => void;
  disabled?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  label: string;
  defaultOpenHour?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative flex items-center">
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label={`${label}${value ? `: ${formatTime12h(value)}` : ""}`}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 text-left text-[14px] tabular-nums transition-colors hover:bg-hover/40 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          allowClear && value ? "pr-9" : ""
        }`}
      >
        <span className={value ? "font-medium text-ink" : "text-muted"}>
          {value ? formatTime12h(value) : placeholder}
        </span>
        {(!allowClear || !value) && (
          <Clock3 size={15} className="shrink-0 text-muted" aria-hidden="true" />
        )}
      </button>

      {allowClear && value && !disabled && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={`Clear ${label}`}
          title={`Clear ${label}`}
          className="absolute right-1.5 grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}

      {open &&
        createPortal(
          <ClockPickerModal
            label={label}
            initialValue={value || defaultOpenHour || "09:00"}
            allowClear={allowClear}
            hasValue={Boolean(value)}
            onConfirm={(next) => {
              onChange(next);
              setOpen(false);
            }}
            onClear={() => {
              onChange("");
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </div>
  );
}

function ClockPickerModal({
  label,
  initialValue,
  allowClear,
  hasValue,
  onConfirm,
  onClear,
  onClose,
}: {
  label: string;
  initialValue: string;
  allowClear: boolean;
  hasValue: boolean;
  onConfirm: (next24h: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const initial = split24h(initialValue);
  const [hour12, setHour12] = useState(initial.hour12);
  const [minute, setMinute] = useState(initial.minute);
  const [period, setPeriod] = useState<Period>(initial.period);
  const [mode, setMode] = useState<DialMode>("hour");
  const [keyboardMode, setKeyboardMode] = useState(false);

  const dialRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function applyDialPoint(clientX: number, clientY: number) {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg < 0) deg += 360;

    if (mode === "hour") {
      const snapped = Math.round(deg / 30) % 12;
      setHour12(snapped === 0 ? 12 : snapped);
    } else {
      const snapped = Math.round(deg / 6) % 60;
      setMinute(snapped);
    }
  }

  function onDialPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (activePointerRef.current !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    activePointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    applyDialPoint(event.clientX, event.clientY);
  }

  function onDialPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (activePointerRef.current !== event.pointerId) return;
    applyDialPoint(event.clientX, event.clientY);
  }

  function onDialPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (activePointerRef.current !== event.pointerId) return;
    activePointerRef.current = null;
    if (mode === "hour") {
      setMode("minute");
    }
  }

  const angleDeg =
    mode === "hour" ? (hour12 % 12) * 30 : minute * 6;
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  const handX = DIAL_CENTER + Math.cos(angleRad) * DIAL_RADIUS;
  const handY = DIAL_CENTER + Math.sin(angleRad) * DIAL_RADIUS;

  return (
    <div
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Select ${label}`}
      onClick={onClose}
    >
      <div
        className="sheet-panel scroll-contain w-full overflow-y-auto rounded-t-2xl border border-line bg-card px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-xl sm:max-w-xs sm:rounded-2xl sm:p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-[13px] font-medium text-muted">{label}</p>

        {/* Android-style digital readout + AM/PM toggle */}
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 font-display text-4xl font-bold tabular-nums">
            {keyboardMode ? (
              <>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={12}
                  value={hour12}
                  aria-label="Hour"
                  onChange={(event) => {
                    const n = Number(event.target.value);
                    if (Number.isFinite(n) && n >= 1 && n <= 12) {
                      setHour12(Math.trunc(n));
                    }
                  }}
                  className="h-14 w-16 rounded-xl border border-line bg-surface text-center text-3xl text-ink focus:border-accent focus:outline-none"
                />
                <span className="text-muted">:</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={59}
                  value={String(minute).padStart(2, "0")}
                  aria-label="Minute"
                  onChange={(event) => {
                    const n = Number(event.target.value);
                    if (Number.isFinite(n) && n >= 0 && n <= 59) {
                      setMinute(Math.trunc(n));
                    }
                  }}
                  className="h-14 w-16 rounded-xl border border-line bg-surface text-center text-3xl text-ink focus:border-accent focus:outline-none"
                />
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMode("hour")}
                  className={`min-w-16 rounded-xl px-2.5 py-2 transition-colors ${
                    mode === "hour"
                      ? "bg-pastel-coral text-accent"
                      : "bg-sidebar/70 text-ink hover:bg-hover"
                  }`}
                >
                  {String(hour12).padStart(2, "0")}
                </button>
                <span className="text-muted">:</span>
                <button
                  type="button"
                  onClick={() => setMode("minute")}
                  className={`min-w-16 rounded-xl px-2.5 py-2 transition-colors ${
                    mode === "minute"
                      ? "bg-pastel-coral text-accent"
                      : "bg-sidebar/70 text-ink hover:bg-hover"
                  }`}
                >
                  {String(minute).padStart(2, "0")}
                </button>
              </>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="AM or PM"
            className="grid grid-rows-2 overflow-hidden rounded-xl border border-line bg-sidebar p-0.5"
          >
            {(["AM", "PM"] as const).map((entry) => {
              const active = period === entry;
              return (
                <button
                  key={entry}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPeriod(entry)}
                  className={`min-h-7 px-3 text-[13px] font-semibold transition-colors ${
                    active
                      ? "rounded-lg bg-card text-accent shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {entry}
                </button>
              );
            })}
          </div>
        </div>

        {/* Circular analog clock dial */}
        {!keyboardMode && (
          <div className="mt-5 flex justify-center">
            <div
              ref={dialRef}
              onPointerDown={onDialPointerDown}
              onPointerMove={onDialPointerMove}
              onPointerUp={onDialPointerUp}
              onPointerCancel={() => {
                activePointerRef.current = null;
              }}
              className="relative size-60 touch-none select-none rounded-full bg-sidebar/80"
            >
              <svg
                width={DIAL_SIZE}
                height={DIAL_SIZE}
                viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                className="pointer-events-none absolute inset-0"
                aria-hidden="true"
              >
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r="3.5"
                  fill="var(--color-accent)"
                />
                <line
                  x1={DIAL_CENTER}
                  y1={DIAL_CENTER}
                  x2={handX}
                  y2={handY}
                  stroke="var(--color-accent)"
                  strokeWidth="2.2"
                />
                <circle
                  cx={handX}
                  cy={handY}
                  r="18"
                  fill="var(--color-accent)"
                />
                {mode === "minute" && minute % 5 !== 0 && (
                  <circle cx={handX} cy={handY} r="3" fill="#ffffff" />
                )}
              </svg>

              {(mode === "hour" ? HOUR_MARKS : MINUTE_MARKS).map((mark, index) => {
                const rad = ((index * 30 - 90) * Math.PI) / 180;
                const x = DIAL_CENTER + Math.cos(rad) * DIAL_RADIUS;
                const y = DIAL_CENTER + Math.sin(rad) * DIAL_RADIUS;
                const selected =
                  mode === "hour" ? hour12 === mark : minute === mark;
                return (
                  <span
                    key={mark}
                    style={{ left: `${x}px`, top: `${y}px` }}
                    className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[14px] font-semibold tabular-nums ${
                      selected ? "text-white" : "text-ink"
                    }`}
                  >
                    {mode === "hour" ? mark : String(mark).padStart(2, "0")}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setKeyboardMode((v) => !v)}
            aria-label={keyboardMode ? "Switch to clock dial" : "Switch to keyboard input"}
            title={keyboardMode ? "Clock dial" : "Type time"}
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
          >
            {keyboardMode ? (
              <Clock3 size={17} aria-hidden="true" />
            ) : (
              <Keyboard size={17} aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {allowClear && hasValue && (
              <button
                type="button"
                onClick={onClear}
                className="min-h-9 rounded-lg px-3 text-[13px] font-medium text-muted hover:bg-hover hover:text-accent"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-9 rounded-lg px-3 text-[13px] font-medium text-muted hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(to24hString(hour12, minute, period))}
              className="min-h-9 rounded-lg bg-accent px-4 text-[13px] font-semibold text-white"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
