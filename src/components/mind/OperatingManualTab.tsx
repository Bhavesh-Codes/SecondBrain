import { useId, useState, type FormEvent } from "react";
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ManualSection } from "../../lib/config";
import type { ManualItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

const SECTIONS: readonly {
  key: ManualSection;
  title: string;
  description: string;
  placeholder: string;
  emptyText: string;
}[] = [
  {
    key: "rules",
    title: "Read everyday",
    description: "Non-negotiable rules and promoted fixes to review daily.",
    placeholder: "Add a daily rule...",
    emptyText: "No daily rules yet. Add your own or promote a Sherlock fix.",
  },
  {
    key: "inDoubt",
    title: "When in doubt",
    description: "Short reminders for moments of hesitation or resistance.",
    placeholder: "Add a reset reminder...",
    emptyText: "No reminders yet.",
  },
  {
    key: "preventive",
    title: "Preventive measures",
    description: "Environmental guardrails that stop slips before they start.",
    placeholder: "Add a preventive guardrail...",
    emptyText: "No preventive measures yet.",
  },
  {
    key: "purpose",
    title: "My purpose",
    description: "Reasons and commitments you are building toward.",
    placeholder: "Add a purpose statement...",
    emptyText: "No purpose items yet.",
  },
  {
    key: "visualization",
    title: "Visualization targets",
    description: "Concrete targets with optional reference links.",
    placeholder: "Target label...",
    emptyText: "No visualization targets yet.",
  },
];

export function OperatingManualTab({
  items,
  readOnly,
  onAdd,
  onUpdate,
  onTogglePurpose,
  onRemove,
}: {
  items: readonly ManualItem[];
  readOnly: boolean;
  onAdd: (section: ManualSection, text: string, url?: string) => Promise<unknown>;
  onUpdate: (
    id: Id<"manualItems">,
    text: string,
    url?: string | null,
  ) => Promise<unknown>;
  onTogglePurpose: (id: Id<"manualItems">) => Promise<unknown>;
  onRemove: (id: Id<"manualItems">) => Promise<unknown>;
}) {
  return (
    <div className="space-y-4">
      {SECTIONS.map((section) => (
        <ManualSectionCard
          key={section.key}
          section={section}
          items={items.filter((item) => item.section === section.key)}
          readOnly={readOnly}
          onAdd={(text, url) => onAdd(section.key, text, url)}
          onUpdate={onUpdate}
          onTogglePurpose={onTogglePurpose}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}

function ManualSectionCard({
  section,
  items,
  readOnly,
  onAdd,
  onUpdate,
  onTogglePurpose,
  onRemove,
}: {
  section: (typeof SECTIONS)[number];
  items: readonly ManualItem[];
  readOnly: boolean;
  onAdd: (text: string, url?: string) => Promise<unknown>;
  onUpdate: (
    id: Id<"manualItems">,
    text: string,
    url?: string | null,
  ) => Promise<unknown>;
  onTogglePurpose: (id: Id<"manualItems">) => Promise<unknown>;
  onRemove: (id: Id<"manualItems">) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<Id<"manualItems"> | null>(null);
  const [editText, setEditText] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const inputId = useId();
  const isViz = section.key === "visualization";
  const isPurpose = section.key === "purpose";

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (text.trim().length === 0) {
      return;
    }
    setSaving(true);
    try {
      await onAdd(text.trim(), isViz && url.trim() ? url.trim() : undefined);
      setText("");
      setUrl("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add item.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(item: ManualItem) {
    setEditingId(item._id);
    setEditText(item.text);
    setEditUrl(item.url ?? "");
    setEditError(null);
  }

  async function saveEdit(id: Id<"manualItems">) {
    setEditError(null);
    if (editText.trim().length === 0) {
      setEditError("Item cannot be empty.");
      return;
    }
    try {
      await onUpdate(
        id,
        editText.trim(),
        isViz ? (editUrl.trim() ? editUrl.trim() : null) : undefined,
      );
      setEditingId(null);
    } catch (caught) {
      setEditError(
        caught instanceof Error ? caught.message : "Could not update item.",
      );
    }
  }

  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <h2 className="text-sm font-semibold">{section.title}</h2>
      <p className="mt-0.5 text-xs text-muted">{section.description}</p>

      <form onSubmit={handleAdd} className="mt-3 flex flex-wrap gap-2">
        <label htmlFor={inputId} className="sr-only">
          {section.title}
        </label>
        <input
          id={inputId}
          value={text}
          disabled={readOnly || saving}
          maxLength={500}
          onChange={(event) => setText(event.target.value)}
          placeholder={section.placeholder}
          className="h-10 min-w-[12rem] flex-1 rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
        />
        {isViz && (
          <input
            type="url"
            value={url}
            disabled={readOnly || saving}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://... (optional)"
            aria-label="Optional reference URL"
            className="h-10 min-w-[11rem] flex-1 rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
        )}
        <button
          type="submit"
          disabled={readOnly || saving || text.trim().length === 0}
          className="flex h-10 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          <Plus size={16} aria-hidden="true" />
          Add
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-accent">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-muted">{section.emptyText}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {items.map((item) => (
            <li key={item._id} className="py-2.5">
              {editingId === item._id ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={editText}
                      onChange={(event) => setEditText(event.target.value)}
                      maxLength={500}
                      autoFocus
                      className="h-9 min-w-[10rem] flex-1 rounded-lg border border-line bg-surface px-2.5 text-sm focus:border-accent focus:outline-none"
                    />
                    {isViz && (
                      <input
                        type="url"
                        value={editUrl}
                        onChange={(event) => setEditUrl(event.target.value)}
                        placeholder="https://... (optional)"
                        className="h-9 min-w-[10rem] flex-1 rounded-lg border border-line bg-surface px-2.5 text-sm focus:border-accent focus:outline-none"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => void saveEdit(item._id)}
                      className="h-9 rounded-lg bg-accent px-3 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
                      aria-label="Cancel edit"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                  {editError && (
                    <p role="alert" className="text-xs text-accent">
                      {editError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  {isPurpose && (
                    <button
                      type="button"
                      onClick={() => void onTogglePurpose(item._id)}
                      disabled={readOnly}
                      aria-label={`Mark ${item.text} ${item.done ? "not done" : "done"}`}
                      className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg hover:bg-hover disabled:opacity-50"
                    >
                      {item.done ? (
                        <span className="grid size-5 place-items-center rounded-md bg-emerald-600 text-white">
                          <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="size-5 rounded-md border-2 border-muted/50 bg-surface" />
                      )}
                    </button>
                  )}

                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm leading-snug ${
                          item.done ? "text-muted line-through" : "text-ink"
                        }`}
                      >
                        {item.text}
                      </span>
                      {item.sourceProblemId !== undefined && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          <Sparkles size={10} aria-hidden="true" />
                          Promoted
                        </span>
                      )}
                    </div>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                        Open target
                      </a>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      disabled={readOnly}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:opacity-30"
                      aria-label={`Edit ${item.text}`}
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemove(item._id)}
                      disabled={readOnly}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent disabled:opacity-30"
                      aria-label={`Delete ${item.text}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
