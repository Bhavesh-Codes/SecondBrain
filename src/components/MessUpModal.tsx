import { useEffect, useId, useState, type FormEvent } from "react";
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

  useEffect(() => {
    setScript(initialScript);
  }, [initialScript]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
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
      onClose();
      void navigate("/mind", { state: { tab: "sherlock", problemId } });
    } catch {
      setError("Could not submit reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${prefix}-title`}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-line bg-card p-5 shadow-xl sm:rounded-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent dark:bg-accent/15">
              <ShieldAlert size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 id={`${prefix}-title`} className="text-base font-semibold">
                When you mess up
              </h2>
              <p className="text-xs text-muted">
                Reset cleanly and turn the slip into a Sherlock case.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Three recovery rules */}
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {MESS_UP_RULES.map((rule, index) => (
            <li
              key={rule}
              className="rounded-lg border border-line bg-sidebar/60 px-3 py-2.5 text-xs font-semibold text-ink"
            >
              <span className="mr-1.5 text-accent">{index + 1}.</span>
              {rule}
            </li>
          ))}
        </ul>

        {/* Editable personal reset script */}
        <div className="mt-4 rounded-xl border border-line bg-surface/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-script`}
              className="text-xs font-semibold text-muted"
            >
              Personal reset script
            </label>
            <button
              type="button"
              onClick={() => void handleSaveScript()}
              disabled={readOnly || savingScript}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-card px-2.5 text-xs font-semibold text-ink hover:bg-hover disabled:opacity-50"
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
            className="mt-2 w-full rounded-lg border border-line bg-card p-2.5 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>

        {/* 3-field intake -> Sherlock case */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-issue`}
              className="block text-xs font-medium text-muted"
            >
              What happened
            </label>
            <input
              id={`${prefix}-issue`}
              value={issue}
              disabled={readOnly || submitting}
              maxLength={1000}
              autoFocus
              onChange={(event) => setIssue(event.target.value)}
              placeholder="State the slip plainly without self-attack"
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-need`}
              className="block text-xs font-medium text-muted"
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
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-solution`}
              className="block text-xs font-medium text-muted"
            >
              Contingency plan
            </label>
            <input
              id={`${prefix}-solution`}
              value={solution}
              disabled={readOnly || submitting}
              maxLength={1000}
              onChange={(event) => setSolution(event.target.value)}
              placeholder="What concrete action puts today back on track?"
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-accent">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={readOnly || submitting}
              className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitting ? "Opening Sherlock..." : "Send to Sherlock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
