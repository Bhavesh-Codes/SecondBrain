import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useNavigate } from "react-router";
import { useMutation } from "convex/react";
import { Check, ShieldAlert, X } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { DEFAULT_MESS_UP_SCRIPT, MESS_UP_RULES } from "../lib/config";

export function MessUpModal({
  open,
  initialScript,
  readOnly,
  onClose,
}: {
  open: boolean;
  initialScript: string;
  readOnly: boolean;
  onClose: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setClosing(false);
      onClose();
    }, 200);
  }, [closing, onClose]);

  useEffect(() => {
    if (open) {
      setClosing(false);
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open]);

  if (!open && !closing) {
    return null;
  }

  return (
    <MessUpModalContent
      closing={closing}
      initialScript={initialScript}
      readOnly={readOnly}
      onCloseImmediate={onClose}
      onRequestClose={requestClose}
    />
  );
}

function MessUpModalContent({
  closing,
  initialScript,
  readOnly,
  onCloseImmediate,
  onRequestClose,
}: {
  closing: boolean;
  initialScript: string;
  readOnly: boolean;
  onCloseImmediate: () => void;
  onRequestClose: () => void;
}) {
  const navigate = useNavigate();
  const updateSettings = useMutation(api.settings.update);
  const submitMessUp = useMutation(api.mind.submitMessUp);

  const [script, setScript] = useState(initialScript);
  const [scriptSaved, setScriptSaved] = useState(false);
  const [savingScript, setSavingScript] = useState(false);

  const [issue, setIssue] = useState("");
  const [underlyingNeed, setUnderlyingNeed] = useState("");
  const [solution, setSolution] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefix = useId();

  // Direct DOM refs for 1:1 touch tracking without React re-renders per move.
  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragStartYRef = useRef(0);
  const dragStartTimeRef = useRef(0);
  const currentOffsetYRef = useRef(0);

  useEffect(() => {
    setScript(initialScript);
  }, [initialScript]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onRequestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onRequestClose]);

  function onHandlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointerIdRef.current !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    dragPointerIdRef.current = event.pointerId;
    dragStartYRef.current = event.clientY;
    dragStartTimeRef.current = Date.now();
    currentOffsetYRef.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    panelRef.current?.setAttribute("data-swiping", "true");
  }

  function onHandlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointerIdRef.current !== event.pointerId) return;
    const rawDelta = event.clientY - dragStartYRef.current;
    // Rubber-band resistance when dragging upward past natural top boundary.
    const dy = rawDelta < 0 ? rawDelta * 0.22 : rawDelta;
    currentOffsetYRef.current = dy;

    if (panelRef.current) {
      panelRef.current.style.transform = `translateY(${dy}px)`;
    }
    if (backdropRef.current && dy > 0) {
      const progress = Math.max(0.15, 1 - dy / 340);
      backdropRef.current.style.opacity = String(progress);
    }
  }

  function finishDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointerIdRef.current !== event.pointerId) return;
    dragPointerIdRef.current = null;
    const dy = currentOffsetYRef.current;
    const elapsed = Math.max(1, Date.now() - dragStartTimeRef.current);
    const velocity = dy > 0 ? dy / elapsed : 0;

    panelRef.current?.removeAttribute("data-swiping");
    if (backdropRef.current) {
      backdropRef.current.style.opacity = "";
    }

    if (dy >= 90 || velocity > 0.11) {
      if (panelRef.current) {
        panelRef.current.style.transform = "";
      }
      onRequestClose();
    } else if (panelRef.current) {
      panelRef.current.style.transform = "";
    }
  }

  async function handleSaveScript() {
    setSavingScript(true);
    setScriptSaved(false);
    try {
      await updateSettings({
        messUpScript: script.trim() || DEFAULT_MESS_UP_SCRIPT,
      });
      setScriptSaved(true);
    } catch {
      setError("Could not save reset script.");
    } finally {
      setSavingScript(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (issue.trim().length === 0) {
      setError("Describe what happened.");
      return;
    }
    setSubmitting(true);
    try {
      const problemId = await submitMessUp({
        issue: issue.trim(),
        underlyingNeed: underlyingNeed.trim(),
        solution: solution.trim(),
      });
      setIssue("");
      setUnderlyingNeed("");
      setSolution("");
      onCloseImmediate();
      void navigate("/mind", { state: { tab: "sherlock", problemId } });
    } catch {
      setError("Could not submit reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      ref={backdropRef}
      data-closing={closing ? "true" : undefined}
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${prefix}-title`}
      onClick={onRequestClose}
    >
      <div
        ref={panelRef}
        data-closing={closing ? "true" : undefined}
        className="sheet-panel scroll-contain max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-line bg-card px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-xl sm:rounded-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Mobile drag-to-dismiss handle */}
        <div
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="flex cursor-grab touch-pan-x justify-center py-2 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1 w-10 rounded-full bg-line" />
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-pastel-coral text-accent">
              <ShieldAlert size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 id={`${prefix}-title`} className="text-lg font-semibold tracking-tight">
                When you mess up
              </h2>
              <p className="text-[13px] text-muted">
                Reset cleanly and turn the slip into a Sherlock case.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Three recovery rules */}
        <ul className="mt-5 grid gap-3 border-y border-line py-3.5 sm:grid-cols-3">
          {MESS_UP_RULES.map((rule, index) => (
            <li
              key={rule}
              className="text-[13px] font-semibold text-ink"
            >
              <span className="mr-1.5 text-accent tabular-nums">{index + 1}.</span>
              {rule}
            </li>
          ))}
        </ul>

        {/* Editable personal reset script */}
        <div className="mt-4 border-b border-line pb-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-script`}
              className="text-[13px] font-semibold text-muted"
            >
              Personal reset script
            </label>
            <button
              type="button"
              onClick={() => void handleSaveScript()}
              disabled={readOnly || savingScript}
              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-[13px] font-semibold text-ink hover:bg-hover disabled:opacity-50"
            >
              {scriptSaved && (
                <Check size={12} className="text-emerald-600" aria-hidden="true" />
              )}
              {savingScript ? "Saving..." : scriptSaved ? "Saved" : "Save"}
            </button>
          </div>
          <textarea
            id={`${prefix}-script`}
            rows={3}
            value={script}
            disabled={readOnly}
            onChange={(event) => {
              setScript(event.target.value);
              setScriptSaved(false);
            }}
            className="mt-2 w-full rounded-lg border border-line bg-surface p-2.5 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>

        {/* 3-field intake -> Sherlock case */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-issue`}
              className="block text-[13px] font-medium text-muted"
            >
              What happened
            </label>
            <input
              id={`${prefix}-issue`}
              value={issue}
              disabled={readOnly || submitting}
              maxLength={1000}
              onChange={(event) => setIssue(event.target.value)}
              placeholder="State the slip plainly without self-attack"
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-need`}
              className="block text-[13px] font-medium text-muted"
            >
              Why / underlying need
            </label>
            <input
              id={`${prefix}-need`}
              value={underlyingNeed}
              disabled={readOnly || submitting}
              maxLength={1000}
              onChange={(event) => setUnderlyingNeed(event.target.value)}
              placeholder="Fatigue, avoidance, overwhelm, unclear next step..."
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-solution`}
              className="block text-[13px] font-medium text-muted"
            >
              Contingency plan
            </label>
            <input
              id={`${prefix}-solution`}
              value={solution}
              disabled={readOnly || submitting}
              maxLength={1000}
              enterKeyHint="send"
              onChange={(event) => setSolution(event.target.value)}
              placeholder="What concrete action puts today back on track?"
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-accent">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onRequestClose}
              className="min-h-10 rounded-lg px-3 text-[14px] font-medium text-muted hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={readOnly || submitting}
              className="min-h-10 rounded-lg bg-accent px-4 text-[14px] font-semibold text-white disabled:opacity-50"
            >
              {submitting ? "Opening Sherlock..." : "Send to Sherlock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
