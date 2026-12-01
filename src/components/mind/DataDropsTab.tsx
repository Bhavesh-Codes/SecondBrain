import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Plus, Search, Trash2 } from "lucide-react";
import { formatDateMedium, isDateString } from "../../lib/dates";
import type { DataDropItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

export function DataDropsTab({
  drops,
  today,
  readOnly,
  onAdd,
  onRemove,
  onInvestigate,
}: {
  drops: readonly DataDropItem[];
  today: string;
  readOnly: boolean;
  onAdd: (date: string, text: string) => Promise<unknown>;
  onRemove: (id: Id<"dataDrops">) => Promise<unknown>;
  onInvestigate: (id: Id<"dataDrops">) => Promise<unknown>;
}) {
  const [date, setDate] = useState(today);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dateId = useId();
  const textId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!isDateString(date)) {
      setError("Choose a valid date.");
      return;
    }
    if (text.trim().length === 0) {
      setError("Write an objective observation.");
      return;
    }
    setSaving(true);
    try {
      await onAdd(date, text.trim());
      setText("");
    } catch {
      setError("Could not save observation.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-line bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Log behavior data drop
        </h2>
        <p className="mt-0.5 text-[13px] text-muted">
          Record what actually happened without judgment. Investigate patterns in Sherlock.
        </p>

        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[11rem_1fr]">
            <div className="space-y-1.5">
              <label htmlFor={dateId} className="block text-xs font-medium text-muted">
                Date
              </label>
              <input
                id={dateId}
                type="date"
                value={date}
                disabled={readOnly || saving}
                onChange={(event) => setDate(event.target.value)}
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={textId} className="block text-xs font-medium text-muted">
                Objective observation
              </label>
              <input
                id={textId}
                value={text}
                disabled={readOnly || saving}
                maxLength={1000}
                onChange={(event) => setText(event.target.value)}
                placeholder="e.g. Delayed starting deep work by 45m after checking messages"
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-accent">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={readOnly || saving || text.trim().length === 0}
            className="flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Plus size={16} aria-hidden="true" />
            {saving ? "Logging..." : "Log drop"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-line bg-card">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">Recent observations</h2>
        </div>

        {drops.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-muted">
              No data drops yet. Log objective observations as you notice patterns.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {drops.map((drop) => {
              const investigated = drop.problemId !== undefined;
              return (
                <li
                  key={drop._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted">
                      {formatDateMedium(drop.date)}
                    </p>
                    <p className="mt-0.5 text-sm text-ink">{drop.text}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onInvestigate(drop._id)}
                      disabled={readOnly}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        investigated
                          ? "border-line bg-sidebar text-ink hover:bg-hover"
                          : "border-accent/30 bg-accent-soft text-accent hover:bg-accent/15 dark:bg-accent/15"
                      }`}
                    >
                      <Search size={13} aria-hidden="true" />
                      {investigated ? "Open case" : "Investigate"}
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemove(drop._id)}
                      disabled={readOnly}
                      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:opacity-30"
                      aria-label="Delete observation"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
