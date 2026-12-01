import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Pause,
  Play,
  Square,
  Timer,
  X,
} from "lucide-react";
import type { ActiveFocusSession, TodayTask } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

const PRESETS = [25, 50, 90] as const;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatFocusTotal(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.52);
  } catch {
    // Ignore audio errors if blocked by browser autoplay rules.
  }
}

export function FocusTimer({
  activeSession,
  latestCompletedId,
  todayFocusSeconds,
  tasks,
  selectedTaskId,
  readOnly,
  onStart,
  onPause,
  onResume,
  onComplete,
  onCancel,
  onDismiss,
}: {
  activeSession: ActiveFocusSession;
  latestCompletedId: string | null;
  todayFocusSeconds: number;
  tasks: readonly TodayTask[];
  selectedTaskId: Id<"tasks"> | null;
  readOnly: boolean;
  onStart: (plannedMinutes: number, taskId?: Id<"tasks">) => Promise<unknown>;
  onPause: (id: Id<"focusSessions">) => Promise<unknown>;
  onResume: (id: Id<"focusSessions">) => Promise<unknown>;
  onComplete: (id: Id<"focusSessions">) => Promise<unknown>;
  onCancel: (id: Id<"focusSessions">) => Promise<unknown>;
  onDismiss?: () => void;
}) {
  const [minutes, setMinutes] = useState(25);
  const [customMinutes, setCustomMinutes] = useState("");
  const [taskId, setTaskId] = useState<string>(selectedTaskId ?? "");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [keepAwake, setKeepAwake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const seenCompletedRef = useRef<string | null>(latestCompletedId);

  useEffect(() => {
    if (selectedTaskId) {
      setTaskId(selectedTaskId);
    }
  }, [selectedTaskId]);

  useEffect(() => {
    if (
      latestCompletedId !== null &&
      seenCompletedRef.current !== null &&
      latestCompletedId !== seenCompletedRef.current
    ) {
      playCompletionChime();
      if ("vibrate" in navigator) {
        navigator.vibrate([200, 100, 200]);
      }
      if (
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification("Focus block complete", {
          body: "Your focus session finished and time was credited.",
        });
      }
    }
    seenCompletedRef.current = latestCompletedId;
  }, [latestCompletedId]);

  useEffect(() => {
    if (activeSession?.status !== "running") {
      return;
    }
    const tick = () => setNowMs(Date.now());
    tick();
    const interval = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [activeSession?.status, activeSession?._id]);

  useEffect(() => {
    const activeRunning = activeSession?.status === "running";
    if (!keepAwake || !activeRunning || !("wakeLock" in navigator)) {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const request = async () => {
      try {
        const sentinel = await (
          navigator as unknown as {
            wakeLock: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock.request("screen");
        if (cancelled) {
          void sentinel.release().catch(() => undefined);
        } else {
          wakeLockRef.current = sentinel;
        }
      } catch {
        // Ignore unsupported or denied wake lock.
      }
    };
    void request();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void request();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
    };
  }, [keepAwake, activeSession?.status]);

  async function runAction(fn: () => Promise<unknown>) {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const wakeLockSupported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const notifSupported = typeof window !== "undefined" && "Notification" in window;
  const attachedTask = activeSession?.taskId
    ? tasks.find((t) => t._id === activeSession.taskId)
    : undefined;

  if (activeSession !== null) {
    const effectiveNow =
      activeSession.status === "paused" && activeSession.pausedAt !== undefined
        ? activeSession.pausedAt
        : nowMs;
    const elapsed = Math.max(
      0,
      Math.floor(
        (effectiveNow -
          activeSession.startedAt -
          activeSession.accumulatedPausedMs) /
          1000,
      ),
    );
    const remaining = Math.max(0, activeSession.plannedSeconds - elapsed);
    const progress =
      activeSession.plannedSeconds === 0
        ? 100
        : Math.min(100, (elapsed / activeSession.plannedSeconds) * 100);

    return (
      <section className="rounded-xl border border-accent/30 bg-pastel-coral p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer size={18} className="text-accent" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                {activeSession.status === "paused"
                  ? "Focus paused"
                  : "Focus session active"}
              </h2>
              {attachedTask && (
                <p className="text-[13px] text-muted">{attachedTask.title}</p>
              )}
            </div>
          </div>
          <span className="text-[13px] font-medium text-muted tabular-nums">
            Focused today: {formatFocusTotal(todayFocusSeconds)}
          </span>
        </div>

        <p className="mt-5 text-center text-5xl font-bold tracking-tight tabular-nums text-ink sm:text-6xl">
          {formatClock(remaining)}
        </p>

        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-sidebar">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {activeSession.status === "running" ? (
            <button
              type="button"
              disabled={readOnly || busy}
              onClick={() => void runAction(() => onPause(activeSession._id))}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-hover disabled:opacity-50"
            >
              <Pause size={15} aria-hidden="true" />
              Pause
            </button>
          ) : (
            <button
              type="button"
              disabled={readOnly || busy}
              onClick={() => void runAction(() => onResume(activeSession._id))}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Play size={15} aria-hidden="true" />
              Resume
            </button>
          )}
          <button
            type="button"
            disabled={readOnly || busy}
            onClick={() => void runAction(() => onComplete(activeSession._id))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-4 text-sm font-semibold text-emerald-700 dark:text-emerald-300 disabled:opacity-50"
          >
            <CheckCircle2 size={15} aria-hidden="true" />
            Finish
          </button>
          <button
            type="button"
            disabled={readOnly || busy}
            onClick={() => void runAction(() => onCancel(activeSession._id))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted hover:bg-hover hover:text-accent disabled:opacity-50"
          >
            <Square size={14} aria-hidden="true" />
            Cancel
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
          {wakeLockSupported && (
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={keepAwake}
                onChange={(event) => setKeepAwake(event.target.checked)}
                className="size-4 accent-[var(--color-accent)]"
              />
              Keep screen awake
            </label>
          )}
          {notifSupported && Notification.permission === "default" && (
            <button
              type="button"
              onClick={() => void Notification.requestPermission()}
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              <BellRing size={12} aria-hidden="true" />
              Enable completion alert
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-2 text-center text-xs text-accent">
            {error}
          </p>
        )}
      </section>
    );
  }

  const effectiveMinutes = customMinutes.trim()
    ? Number(customMinutes.trim())
    : minutes;

  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <Timer size={18} className="text-accent" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Focus timer
            </h2>
            <p className="text-[13px] text-muted">
              Server-synced timer that credits time even if you lock your phone.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-medium text-muted tabular-nums">
            Focused today: {formatFocusTotal(todayFocusSeconds)}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="grid size-8 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink"
              aria-label="Close focus timer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-line bg-sidebar p-0.5">
          {PRESETS.map((preset) => {
            const active = customMinutes.trim() === "" && minutes === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setMinutes(preset);
                  setCustomMinutes("");
                }}
                className={`min-h-8 rounded px-3 text-[13px] font-semibold tabular-nums transition-colors ${
                  active
                    ? "bg-card text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                {preset} min
              </button>
            );
          })}
        </div>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={240}
          value={customMinutes}
          onChange={(event) => setCustomMinutes(event.target.value)}
          placeholder="Custom min"
          aria-label="Custom focus minutes"
          className="h-9 w-28 rounded-md border border-line bg-card px-2.5 text-[13px] tabular-nums focus:border-accent focus:outline-none"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          value={taskId}
          onChange={(event) => setTaskId(event.target.value)}
          aria-label="Attach focus session to a task"
          className="h-10 min-w-[12rem] flex-1 rounded-md border border-line bg-card px-2.5 text-[15px] focus:border-accent focus:outline-none"
        >
          <option value="">No task attached (general focus)</option>
          {tasks.map((task) => (
            <option key={task._id} value={task._id}>
              {task.title}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={
            readOnly ||
            busy ||
            !Number.isFinite(effectiveMinutes) ||
            effectiveMinutes < 1 ||
            effectiveMinutes > 240
          }
          onClick={() =>
            void runAction(() =>
              onStart(
                effectiveMinutes,
                taskId ? (taskId as Id<"tasks">) : undefined,
              ),
            )
          }
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Play size={15} aria-hidden="true" />
          Start focus
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-accent">
          {error}
        </p>
      )}
    </section>
  );
}
