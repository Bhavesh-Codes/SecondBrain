import { useId, useState, type FormEvent } from "react";
import { CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
import type { ExperimentKind } from "../../lib/config";
import type { ExperimentItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

const COLUMNS: readonly {
  kind: ExperimentKind;
  title: string;
  subtitle: string;
  placeholder: string;
  emptyText: string;
  accentClass: string;
  surfaceClass: string;
}[] = [
  {
    kind: "works",
    title: "What works (Do more)",
    subtitle: "Habits, routines, and setups that reliably produce output.",
    placeholder: "Add something that works...",
    emptyText: "Nothing recorded yet. Note what consistently helps.",
    accentClass: "text-emerald-700 dark:text-emerald-400",
    surfaceClass: "bg-pastel-sage border-emerald-500/20",
  },
  {
    kind: "doesnt",
    title: "What doesn’t work (Change)",
    subtitle: "Patterns that drain energy or derail your schedule.",
    placeholder: "Add something to drop or change...",
    emptyText: "Nothing recorded yet. Note what keeps getting in the way.",
    accentClass: "text-accent",
    surfaceClass: "bg-pastel-coral border-accent/20",
  },
];

export function ExperimentsBoard({
  experiments,
  readOnly,
  onAdd,
  onRemove,
}: {
  experiments: readonly ExperimentItem[];
  readOnly: boolean;
  onAdd: (kind: ExperimentKind, text: string) => Promise<unknown>;
  onRemove: (id: Id<"experiments">) => Promise<unknown>;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Experiment board
        </h2>
        <p className="mt-0.5 text-[13px] text-muted">
          Keep what compounds, cut what doesn’t.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {COLUMNS.map((column) => (
          <div
            key={column.kind}
            className={`rounded-xl border p-5 ${column.surfaceClass}`}
          >
            <ExperimentColumn
              column={column}
              items={experiments.filter((item) => item.kind === column.kind)}
              readOnly={readOnly}
              onAdd={(text) => onAdd(column.kind, text)}
              onRemove={onRemove}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function ExperimentColumn({
  column,
  items,
  readOnly,
  onAdd,
  onRemove,
}: {
  column: (typeof COLUMNS)[number];
  items: readonly ExperimentItem[];
  readOnly: boolean;
  onAdd: (text: string) => Promise<unknown>;
  onRemove: (id: Id<"experiments">) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const Icon = column.kind === "works" ? CheckCircle2 : XCircle;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const cleaned = text.trim();
    if (cleaned.length === 0) {
      return;
    }
    setSaving(true);
    try {
      await onAdd(cleaned);
      setText("");
    } catch {
      setError("Could not add item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface/60 p-4">
      <div className="flex items-start gap-2">
        <Icon
          size={17}
          className={`mt-0.5 shrink-0 ${column.accentClass}`}
          aria-hidden="true"
        />
        <div>
          <h3 className="text-sm font-semibold">{column.title}</h3>
          <p className="mt-0.5 text-xs text-muted">{column.subtitle}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          {column.title}
        </label>
        <input
          id={inputId}
          value={text}
          disabled={readOnly || saving}
          maxLength={1000}
          onChange={(event) => setText(event.target.value)}
          placeholder={column.placeholder}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={readOnly || saving || text.trim().length === 0}
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-white disabled:opacity-40"
          aria-label={`Add to ${column.title}`}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-accent">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-muted">{column.emptyText}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {items.map((item) => (
            <li
              key={item._id}
              className="flex items-start justify-between gap-2 py-2.5 text-sm"
            >
              <span className="min-w-0 flex-1 leading-snug">{item.text}</span>
              <button
                type="button"
                onClick={() => void onRemove(item._id)}
                disabled={readOnly}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-30"
                aria-label={`Remove ${item.text}`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
