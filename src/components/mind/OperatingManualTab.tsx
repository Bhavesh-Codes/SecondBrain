import { useId, useState, type FormEvent } from "react";
import {
  Compass,
  Flame,
  Pencil,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { ManualSection } from "../../lib/config";
import type { ManualItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";
import { VisualizationSection } from "./VisualizationSection";

const RULES_SECTION = {
  key: "rules" as const,
  title: "Read everyday",
  description: "Non-negotiable rules and promoted fixes to review daily.",
  placeholder: "Add a daily rule...",
  emptyText: "No daily rules yet. Tap + to record one.",
};

const AFFIRMATIONS_SECTION = {
  key: "affirmations" as const,
  title: "Affirmations",
  description: "Present-tense statements to read aloud and drill daily.",
  placeholder: "Add an affirmation...",
  emptyText: "No affirmations yet. Tap + to add one to read daily.",
};

const PURPOSE_SECTION = {
  key: "purpose" as const,
  title: "My purpose",
  description: "Your north star — why the daily discipline matters.",
  placeholder: "Add a purpose statement...",
  emptyText: "No purpose statements yet. Click Add to write what you are building toward.",
};

const TEXT_SECTIONS_BOTTOM: readonly {
  key: ManualSection;
  title: string;
  description: string;
  placeholder: string;
  emptyText: string;
}[] = [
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
];

export function OperatingManualTab({
  items,
  readOnly,
  onGenerateUploadUrl,
  onAdd,
  onUpdate,
  onTogglePurpose: _onTogglePurpose,
  onRemove,
}: {
  items: readonly ManualItem[];
  readOnly: boolean;
  onGenerateUploadUrl: () => Promise<string>;
  onAdd: (input: {
    section: ManualSection;
    text: string;
    url?: string;
    category?: string;
    imageStorageId?: Id<"_storage">;
  }) => Promise<unknown>;
  onUpdate: (
    id: Id<"manualItems">,
    text: string,
    url?: string | null,
    category?: string | null,
  ) => Promise<unknown>;
  onTogglePurpose: (id: Id<"manualItems">) => Promise<unknown>;
  onRemove: (id: Id<"manualItems">) => Promise<unknown>;
}) {
  return (
    <div className="space-y-3.5 sm:space-y-5">
      <div className="grid gap-3.5 sm:gap-5 md:grid-cols-2">
        <ManualSectionCard
          section={RULES_SECTION}
          items={items.filter((item) => item.section === "rules")}
          readOnly={readOnly}
          accentVariant="rules"
          onAdd={(text) => onAdd({ section: "rules", text })}
          onUpdate={(id, text) => onUpdate(id, text)}
          onRemove={onRemove}
        />

        <ManualSectionCard
          section={AFFIRMATIONS_SECTION}
          items={items.filter((item) => item.section === "affirmations")}
          readOnly={readOnly}
          accentVariant="affirmations"
          onAdd={(text) => onAdd({ section: "affirmations", text })}
          onUpdate={(id, text) => onUpdate(id, text)}
          onRemove={onRemove}
        />
      </div>

      <VisualizationSection
        items={items.filter((item) => item.section === "visualization")}
        readOnly={readOnly}
        onGenerateUploadUrl={onGenerateUploadUrl}
        onAdd={(input) => onAdd({ section: "visualization", ...input })}
        onUpdate={onUpdate}
        onRemove={onRemove}
      />

      <ManualSectionCard
        section={PURPOSE_SECTION}
        items={items.filter((item) => item.section === "purpose")}
        readOnly={readOnly}
        accentVariant="purpose"
        onAdd={(text) => onAdd({ section: "purpose", text })}
        onUpdate={(id, text) => onUpdate(id, text)}
        onRemove={onRemove}
      />

      <div className="grid gap-5 md:grid-cols-2">
        {TEXT_SECTIONS_BOTTOM.map((section) => (
          <ManualSectionCard
            key={section.key}
            section={section}
            items={items.filter((item) => item.section === section.key)}
            readOnly={readOnly}
            onAdd={(text) => onAdd({ section: section.key, text })}
            onUpdate={(id, text) => onUpdate(id, text)}
            onRemove={onRemove}
          />
        ))}
      </div>
    </div>
  );
}

function ManualSectionCard({
  section,
  items,
  readOnly,
  accentVariant = "default",
  onAdd,
  onUpdate,
  onRemove,
}: {
  section: {
    key: ManualSection;
    title: string;
    description: string;
    placeholder: string;
    emptyText: string;
  };
  items: readonly ManualItem[];
  readOnly: boolean;
  accentVariant?: "default" | "rules" | "affirmations" | "purpose";
  onAdd: (text: string) => Promise<unknown>;
  onUpdate: (id: Id<"manualItems">, text: string) => Promise<unknown>;
  onRemove: (id: Id<"manualItems">) => Promise<unknown>;
}) {
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<Id<"manualItems"> | null>(null);
  const [editText, setEditText] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const inputId = useId();
  const purposeStyle = accentVariant === "purpose";
  const rulesStyle = accentVariant === "rules";
  const affirmationsStyle = accentVariant === "affirmations";
  const showDescriptionOnMobile = items.length === 0 || adding || managing;

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (text.trim().length === 0) {
      return;
    }
    setSaving(true);
    try {
      await onAdd(text.trim());
      setText("");
      setAdding(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add item.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(item: ManualItem) {
    setEditingId(item._id);
    setEditText(item.text);
    setEditError(null);
  }

  async function saveEdit(id: Id<"manualItems">) {
    setEditError(null);
    if (editText.trim().length === 0) {
      setEditError("Item cannot be empty.");
      return;
    }
    try {
      await onUpdate(id, editText.trim());
      setEditingId(null);
    } catch (caught) {
      setEditError(
        caught instanceof Error ? caught.message : "Could not update item.",
      );
    }
  }

  return (
    <section
      className={
        rulesStyle
          ? "rounded-xl border border-accent/20 bg-pastel-coral p-4 sm:p-5"
          : affirmationsStyle
            ? "rounded-xl border border-blue-500/20 bg-pastel-sky p-4 sm:p-5"
            : purposeStyle
              ? "rounded-xl border border-amber-500/20 bg-pastel-amber p-4 sm:p-5"
              : "rounded-xl border border-line bg-card p-4 sm:p-5"
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {rulesStyle && (
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-card text-accent sm:size-8">
              <Flame size={15} aria-hidden="true" />
            </span>
          )}
          {affirmationsStyle && (
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-card text-blue-600 dark:text-blue-300 sm:size-8">
              <Sun size={15} aria-hidden="true" />
            </span>
          )}
          {purposeStyle && (
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-card text-amber-700 dark:text-amber-300 sm:size-8">
              <Compass size={15} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
              {section.title}
            </h2>
            <p
              className={
                showDescriptionOnMobile
                  ? "mt-0.5 text-[12px] text-muted"
                  : "mt-0.5 hidden text-[12px] text-muted sm:block"
              }
            >
              {section.description}
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex shrink-0 items-center gap-1">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManaging((m) => !m);
                  setEditingId(null);
                }}
                aria-label={managing ? "Done editing" : `Edit ${section.title}`}
                title={managing ? "Done" : "Edit"}
                className={`grid size-8 place-items-center rounded-lg border transition-colors ${
                  managing
                    ? "border-accent/30 bg-accent-soft text-accent"
                    : "border-line bg-card text-muted hover:bg-hover hover:text-ink"
                }`}
              >
                <Pencil size={14} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setAdding((a) => !a)}
              aria-label={adding ? "Close add form" : `Add to ${section.title}`}
              title={adding ? "Close" : "Add"}
              className={`grid size-8 place-items-center rounded-lg border transition-colors ${
                adding
                  ? "border-accent/30 bg-accent-soft text-accent"
                  : "border-line bg-card text-ink hover:bg-hover"
              }`}
            >
              {adding ? (
                <X size={14} aria-hidden="true" />
              ) : (
                <Plus size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>

      {adding && !readOnly && (
        <form onSubmit={handleAdd} className="mt-3 flex flex-wrap gap-2">
          <label htmlFor={inputId} className="sr-only">
            {section.title}
          </label>
          <input
            id={inputId}
            value={text}
            disabled={saving}
            maxLength={500}
            autoFocus
            onChange={(event) => setText(event.target.value)}
            placeholder={section.placeholder}
            className="h-10 min-w-[12rem] flex-1 rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={saving || text.trim().length === 0}
            className="flex h-10 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Plus size={16} aria-hidden="true" />
            Save
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs text-accent">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-muted">{section.emptyText}</p>
      ) : (
        <ul
          className={
            purposeStyle
              ? "mt-3.5 grid gap-2.5 sm:grid-cols-2"
              : "mt-3 divide-y divide-line/70"
          }
        >
          {items.map((item) => (
            <li
              key={item._id}
              className={
                purposeStyle
                  ? "rounded-xl border border-amber-500/20 bg-card/90 p-3.5 shadow-xs"
                  : "py-2.5"
              }
            >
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
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          rulesStyle || affirmationsStyle
                            ? "text-[15px] font-semibold leading-snug tracking-tight text-ink sm:text-base"
                            : purposeStyle
                              ? "text-[14px] font-semibold leading-relaxed text-ink"
                              : "text-[14px] leading-relaxed text-ink"
                        }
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
                  </div>

                  {managing && !readOnly && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
                        aria-label={`Edit ${item.text}`}
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onRemove(item._id)}
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-accent"
                        aria-label={`Delete ${item.text}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
