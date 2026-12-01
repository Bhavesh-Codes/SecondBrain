import {
  useId,
  useState,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import {
  ExternalLink,
  Eye,
  ImagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ManualItem } from "../../lib/viewTypes";
import type { Id } from "../../../convex/_generated/dataModel";

const PRESET_CATEGORIES = ["Immediate", "Long term"] as const;

export function VisualizationSection({
  items,
  readOnly,
  onGenerateUploadUrl,
  onAdd,
  onUpdate,
  onRemove,
}: {
  items: readonly ManualItem[];
  readOnly: boolean;
  onGenerateUploadUrl: () => Promise<string>;
  onAdd: (input: {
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
  onRemove: (id: Id<"manualItems">) => Promise<unknown>;
}) {
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<string>("Immediate");
  const [pastedFile, setPastedFile] = useState<File | null>(null);
  const [pastedPreview, setPastedPreview] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>("All");
  const [hiddenImages, setHiddenImages] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<Id<"manualItems"> | null>(null);
  const [editText, setEditText] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editCategory, setEditCategory] = useState<string>("Immediate");
  const [editError, setEditError] = useState<string | null>(null);

  const labelId = useId();

  function attachFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Only image files can be attached.");
      return;
    }
    setError(null);
    if (pastedPreview) {
      URL.revokeObjectURL(pastedPreview);
    }
    setPastedFile(file);
    setPastedPreview(URL.createObjectURL(file));
  }

  function clearAttachedImage() {
    if (pastedPreview) {
      URL.revokeObjectURL(pastedPreview);
    }
    setPastedFile(null);
    setPastedPreview(null);
  }

  function handlePaste(event: ClipboardEvent<HTMLElement>) {
    if (!adding) return;
    const clipboardItems = event.clipboardData?.items;
    if (!clipboardItems) return;
    for (const entry of clipboardItems) {
      if (entry.type.startsWith("image/")) {
        const file = entry.getAsFile();
        if (file) {
          event.preventDefault();
          attachFile(file);
          return;
        }
      }
    }
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (text.trim().length === 0) {
      setError("Give this visualization a caption or label.");
      return;
    }
    setSaving(true);
    try {
      let imageStorageId: Id<"_storage"> | undefined;
      if (pastedFile !== null) {
        const uploadUrl = await onGenerateUploadUrl();
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": pastedFile.type },
          body: pastedFile,
        });
        if (!res.ok) {
          throw new Error("Could not upload image.");
        }
        const json = (await res.json()) as { storageId: Id<"_storage"> };
        imageStorageId = json.storageId;
      }

      await onAdd({
        text: text.trim(),
        ...(url.trim() ? { url: url.trim() } : {}),
        category,
        ...(imageStorageId !== undefined ? { imageStorageId } : {}),
      });
      setText("");
      setUrl("");
      clearAttachedImage();
      setAdding(false);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not add visualization.",
      );
    } finally {
      setSaving(false);
    }
  }

  function startEdit(item: ManualItem) {
    setEditingId(item._id);
    setEditText(item.text);
    setEditUrl(item.url ?? "");
    setEditCategory(item.category ?? "Immediate");
    setEditError(null);
  }

  async function saveEdit(id: Id<"manualItems">) {
    setEditError(null);
    if (editText.trim().length === 0) {
      setEditError("Label cannot be empty.");
      return;
    }
    try {
      await onUpdate(
        id,
        editText.trim(),
        editUrl.trim() ? editUrl.trim() : null,
        editCategory,
      );
      setEditingId(null);
    } catch (caught) {
      setEditError(
        caught instanceof Error ? caught.message : "Could not update item.",
      );
    }
  }

  const filterTabs = ["All", ...PRESET_CATEGORIES] as const;
  const visibleItems =
    activeFilter === "All"
      ? items
      : items.filter((item) => item.category === activeFilter);
  const showDescriptionOnMobile = items.length === 0 || adding || managing;

  return (
    <section
      onPaste={handlePaste}
      className="rounded-xl border border-violet-500/20 bg-pastel-violet p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-card text-violet-600 dark:text-violet-300 sm:size-8">
            <Sparkles size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
              Visualization
            </h2>
            <p
              className={
                showDescriptionOnMobile
                  ? "mt-0.5 text-[12px] text-muted"
                  : "mt-0.5 hidden text-[12px] text-muted sm:block"
              }
            >
              See what you are building toward.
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
                aria-label={managing ? "Done editing" : "Edit visualizations"}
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
              aria-label={adding ? "Close add form" : "Add visualization"}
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

      {/* Add form: hidden unless + Add is clicked */}
      {adding && !readOnly && (
        <form
          onSubmit={handleAdd}
          className="mt-4 space-y-2.5 rounded-xl border border-line bg-card/95 p-3.5"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor={labelId} className="sr-only">
                Visualization caption
              </label>
              <input
                id={labelId}
                value={text}
                disabled={saving}
                maxLength={500}
                autoFocus
                onChange={(event) => setText(event.target.value)}
                placeholder="Caption or target (paste image with Ctrl+V)..."
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
            <input
              type="url"
              value={url}
              disabled={saving}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://... (optional link)"
              aria-label="Optional reference URL"
              className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_CATEGORIES.map((preset) => {
              const active = category === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCategory(preset)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "border-line bg-surface text-muted hover:bg-hover hover:text-ink"
                  }`}
                >
                  {preset}
                </button>
              );
            })}

            <label className="ml-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-hover">
              <ImagePlus size={14} aria-hidden="true" />
              <span>{pastedFile ? "Change image" : "Paste or upload image"}</span>
              <input
                type="file"
                accept="image/*"
                disabled={saving}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) attachFile(file);
                  event.target.value = "";
                }}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={saving || text.trim().length === 0}
              className="inline-flex h-8 items-center gap-1 rounded-md bg-accent px-3 text-xs font-semibold text-white disabled:opacity-40"
            >
              <Plus size={14} aria-hidden="true" />
              {saving ? "Saving..." : "Save"}
            </button>
          </div>

          {pastedPreview && (
            <div className="relative inline-block overflow-hidden rounded-lg border border-line bg-surface">
              <img
                src={pastedPreview}
                alt="Pasted preview"
                className="max-h-40 w-auto object-contain"
              />
              <button
                type="button"
                onClick={clearAttachedImage}
                className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/70 text-white hover:bg-black"
                aria-label="Remove pasted image"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-accent">
              {error}
            </p>
          )}
        </form>
      )}

      {/* Immediate / Long term filter */}
      {items.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter visualization by horizon"
          className="mt-3.5 flex flex-wrap gap-1.5"
        >
          {filterTabs.map((tab) => {
            const active = activeFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(tab)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    : "border-line bg-card text-muted hover:bg-hover hover:text-ink"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <p className="mt-4 text-xs text-muted">
          {items.length === 0
            ? "No visualizations yet. Click Add to paste an image and caption."
            : `Nothing under ${activeFilter} yet.`}
        </p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {visibleItems.map((item) => {
            const hasImage = Boolean(item.imageUrl);
            const imageHidden = Boolean(hiddenImages[item._id]);

            return (
              <article
                key={item._id}
                className="flex flex-col overflow-hidden rounded-xl border border-line bg-card shadow-xs"
              >
                {hasImage && !imageHidden && (
                  <div className="relative bg-sidebar/50">
                    <img
                      src={item.imageUrl}
                      alt={item.text}
                      className="max-h-60 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHiddenImages((prev) => ({
                          ...prev,
                          [item._id]: true,
                        }))
                      }
                      className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-[11px] font-medium text-white hover:bg-black"
                      aria-label={`Close image for ${item.text}`}
                    >
                      <X size={12} aria-hidden="true" />
                      Close
                    </button>
                  </div>
                )}

                <div className="p-3.5">
                  {editingId === item._id ? (
                    <div className="space-y-2">
                      <input
                        value={editText}
                        onChange={(event) => setEditText(event.target.value)}
                        maxLength={500}
                        autoFocus
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-sm focus:border-accent focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {PRESET_CATEGORIES.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setEditCategory(preset)}
                            className={`rounded-md border px-2 py-1 text-xs font-medium ${
                              editCategory === preset
                                ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                : "border-line bg-surface text-muted"
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        type="url"
                        value={editUrl}
                        onChange={(event) => setEditUrl(event.target.value)}
                        placeholder="https://... (optional)"
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-accent focus:outline-none"
                      />
                      {editError && (
                        <p role="alert" className="text-xs text-accent">
                          {editError}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void saveEdit(item._id)}
                          className="h-8 rounded-lg bg-accent px-3 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-8 rounded-lg px-2 text-xs text-muted hover:bg-hover"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {item.category && (
                          <span className="inline-block rounded-md bg-indigo-500/12 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                            {item.category}
                          </span>
                        )}
                        <p className="mt-1 text-sm font-medium leading-snug text-ink">
                          {item.text}
                        </p>
                        {(hasImage && imageHidden) || item.url ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-3">
                            {hasImage && imageHidden && (
                              <button
                                type="button"
                                onClick={() =>
                                  setHiddenImages((prev) => ({
                                    ...prev,
                                    [item._id]: false,
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-300"
                              >
                                <Eye size={12} aria-hidden="true" />
                                Show image
                              </button>
                            )}
                            {item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                              >
                                <ExternalLink size={12} aria-hidden="true" />
                                Open link
                              </a>
                            )}
                          </div>
                        ) : null}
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
