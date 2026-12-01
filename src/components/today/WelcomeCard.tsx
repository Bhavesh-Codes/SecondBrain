import { useState } from "react";
import { Sparkles } from "lucide-react";

export function WelcomeCard({
  readOnly,
  onStartBlank,
  onLoadTemplate,
}: {
  readOnly: boolean;
  onStartBlank: () => Promise<unknown>;
  onLoadTemplate: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState<"blank" | "template" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handle(kind: "blank" | "template", fn: () => Promise<unknown>) {
    setError(null);
    setBusy(kind);
    try {
      await fn();
    } catch {
      setError("Could not complete setup. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-xl border border-accent/30 bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent dark:bg-accent/15">
          <Sparkles size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">Welcome to BRAIN</h2>
          <p className="mt-1 text-sm text-muted">
            Your account starts clean. Start from scratch, or load an editable starter template to see how a 20-point day, deadlines, and the operating manual fit together.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={readOnly || busy !== null}
              onClick={() => void handle("blank", onStartBlank)}
              className="min-h-10 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-hover disabled:opacity-50"
            >
              {busy === "blank" ? "Starting..." : "Start blank"}
            </button>
            <button
              type="button"
              disabled={readOnly || busy !== null}
              onClick={() => void handle("template", onLoadTemplate)}
              className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy === "template" ? "Loading template..." : "Load starter template"}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-xs text-accent">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
