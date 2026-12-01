import { useEffect, useId, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvex, useMutation } from "convex/react";
import {
  Check,
  Download,
  LogOut,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useSettings } from "../hooks/useSettings";
import { useClock } from "../hooks/useClock";
import {
  DEFAULT_PILLAR_SETTINGS,
  PILLAR_COLORS,
  THEMES,
  type PillarSetting,
  type Theme,
} from "../lib/config";
import { browserTimeZone, isValidTimeZone, todayInTimeZone } from "../lib/dates";
import { applyTheme } from "../lib/theme";
import { clearCache } from "../lib/cache";
import { HoldToConfirmButton } from "../components/HoldToConfirmButton";

const THEME_LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export default function Settings() {
  const { data: settings, isLive } = useSettings();
  const readOnly = !isLive;
  const now = useClock();
  const convex = useConvex();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();

  const updateSettings = useMutation(api.settings.update);
  const loadTemplate = useMutation(api.data.loadTemplate);
  const removeTemplate = useMutation(api.data.removeTemplate);
  const importAll = useMutation(api.data.importAll);
  const deleteAllData = useMutation(api.data.deleteAllData);

  const [timezone, setTimezone] = useState(
    () => settings?.timezone ?? browserTimeZone(),
  );
  const [wakeUpTime, setWakeUpTime] = useState(
    () => settings?.wakeUpTime ?? "06:00",
  );
  const [theme, setTheme] = useState<Theme>(() => settings?.theme ?? "light");
  const [pillars, setPillars] = useState<PillarSetting[]>(() =>
    (settings?.pillars ?? DEFAULT_PILLAR_SETTINGS).map((p) => ({ ...p })),
  );
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [templateMsg, setTemplateMsg] = useState<string | null>(null);
  const [templateBusy, setTemplateBusy] = useState(false);

  const [importPayload, setImportPayload] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataBusy, setDataBusy] = useState(false);

  const [deleteText, setDeleteText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  const prefix = useId();

  useEffect(() => {
    if (!settings) return;
    setTimezone(settings.timezone);
    setWakeUpTime(settings.wakeUpTime);
    setTheme(settings.theme);
    setPillars(settings.pillars.map((p) => ({ ...p })));
  }, [settings]);

  const timeZones = useMemo(() => {
    try {
      const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] })
        .supportedValuesOf;
      return fn ? fn("timeZone") : [browserTimeZone(), "UTC"];
    } catch {
      return [browserTimeZone(), "UTC"];
    }
  }, []);

  const today = todayInTimeZone(settings?.timezone ?? browserTimeZone(), now);

  async function handleSavePrefs(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrefsError(null);
    setPrefsSaved(false);
    if (!isValidTimeZone(timezone.trim())) {
      setPrefsError("Enter a valid IANA timezone (e.g. Asia/Kolkata or UTC).");
      return;
    }
    setSavingPrefs(true);
    try {
      await updateSettings({
        timezone: timezone.trim(),
        wakeUpTime,
        theme,
        pillars: pillars.map((p) => ({
          key: p.key,
          label: p.label.trim() || p.key,
          dailyTarget: Math.max(0, Math.min(20, Math.round(p.dailyTarget))),
        })),
      });
      applyTheme(theme);
      setPrefsSaved(true);
    } catch (caught) {
      setPrefsError(
        caught instanceof Error ? caught.message : "Could not save settings.",
      );
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleExport() {
    setDataError(null);
    setDataMsg(null);
    setDataBusy(true);
    try {
      const payload = await convex.query(api.data.exportAll, {});
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `brain-backup-${today}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setDataMsg("Exported backup JSON.");
    } catch {
      setDataError("Could not export data.");
    } finally {
      setDataBusy(false);
    }
  }

  function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    setDataError(null);
    setDataMsg(null);
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (typeof parsed !== "object" || parsed === null || parsed.version !== 1) {
          setDataError("Invalid BRAIN backup file (expected version 1).");
          setImportPayload(null);
          return;
        }
        setImportPayload(parsed);
        setImportFileName(file.name);
      } catch {
        setDataError("Could not parse JSON file.");
        setImportPayload(null);
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  }

  async function handleConfirmImport() {
    if (!importPayload) return;
    setDataBusy(true);
    setDataError(null);
    setDataMsg(null);
    try {
      await importAll({ payload: importPayload });
      setImportPayload(null);
      setImportFileName(null);
      setDataMsg("Backup imported and day scores rebuilt.");
    } catch (caught) {
      setDataError(
        caught instanceof Error ? caught.message : "Import failed.",
      );
    } finally {
      setDataBusy(false);
    }
  }

  async function handleDeleteAll() {
    setDataError(null);
    setDeleteBusy(true);
    try {
      await deleteAllData({ confirmation: deleteText });
      await clearCache();
      setDeleteText("");
      setDataMsg("All account data deleted.");
    } catch (caught) {
      setDataError(
        caught instanceof Error ? caught.message : "Could not delete data.",
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleSignOut() {
    await clearCache();
    await signOut();
    navigate("/today", { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <header className="border-b border-line pb-5">
        <h1 className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-4xl">
          Settings
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          Timezone, theme, pillar targets, starter template and data backup.
        </p>
      </header>

      {/* Preferences */}
      <form
        onSubmit={handleSavePrefs}
        className="space-y-5 rounded-xl border border-line bg-card p-6"
      >
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Preferences
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-tz`}
              className="block text-xs font-medium text-muted"
            >
              Timezone
            </label>
            <input
              id={`${prefix}-tz`}
              list={`${prefix}-tz-list`}
              value={timezone}
              disabled={readOnly}
              onChange={(event) => {
                setTimezone(event.target.value);
                setPrefsSaved(false);
              }}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
            <datalist id={`${prefix}-tz-list`}>
              {timeZones.map((tz) => (
                <option key={tz} value={tz} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${prefix}-wake`}
              className="block text-xs font-medium text-muted"
            >
              Wake-up time
            </label>
            <input
              id={`${prefix}-wake`}
              type="time"
              value={wakeUpTime}
              disabled={readOnly}
              onChange={(event) => {
                setWakeUpTime(event.target.value);
                setPrefsSaved(false);
              }}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-muted">Theme</span>
          <div className="inline-flex rounded-lg border border-line bg-sidebar p-0.5">
            {THEMES.map((entry) => {
              const active = theme === entry;
              return (
                <button
                  key={entry}
                  type="button"
                  disabled={readOnly}
                  onClick={() => {
                    setTheme(entry);
                    applyTheme(entry);
                    setPrefsSaved(false);
                  }}
                  className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-card text-ink shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {THEME_LABELS[entry]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-muted">
            Pillars &amp; daily targets (day score remains capped at 20)
          </span>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {pillars.map((pillar, index) => (
              <div
                key={pillar.key}
                className="rounded-lg border border-line bg-surface/60 p-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: PILLAR_COLORS[pillar.key] }}
                    aria-hidden="true"
                  />
                  <span className="uppercase">{pillar.key}</span>
                </div>
                <input
                  value={pillar.label}
                  disabled={readOnly}
                  maxLength={30}
                  onChange={(event) => {
                    const next = [...pillars];
                    next[index] = { ...pillar, label: event.target.value };
                    setPillars(next);
                    setPrefsSaved(false);
                  }}
                  aria-label={`${pillar.key} label`}
                  className="mt-2 h-9 w-full rounded-lg border border-line bg-card px-2.5 text-sm focus:border-accent focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted">Daily pts</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={20}
                    disabled={readOnly}
                    value={pillar.dailyTarget}
                    onChange={(event) => {
                      const next = [...pillars];
                      next[index] = {
                        ...pillar,
                        dailyTarget: Number(event.target.value),
                      };
                      setPillars(next);
                      setPrefsSaved(false);
                    }}
                    aria-label={`${pillar.label} daily target`}
                    className="h-9 w-16 rounded-lg border border-line bg-card px-2 text-right text-sm tabular-nums focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {prefsError && (
          <p role="alert" className="text-xs text-accent">
            {prefsError}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={readOnly || savingPrefs}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {prefsSaved && <Check size={15} aria-hidden="true" />}
            {savingPrefs
              ? "Saving..."
              : prefsSaved
                ? "Preferences saved"
                : "Save preferences"}
          </button>
        </div>
      </form>

      {/* Starter template */}
      <section className="rounded-xl border border-line bg-card p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
          <Sparkles size={17} className="text-accent" aria-hidden="true" />
          Starter template
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Load editable example tasks, goals, deadlines, and manual entries, or remove any unedited template items.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={readOnly || templateBusy}
            onClick={async () => {
              setTemplateBusy(true);
              setTemplateMsg(null);
              try {
                await loadTemplate({ today });
                setTemplateMsg("Starter template loaded.");
              } finally {
                setTemplateBusy(false);
              }
            }}
            className="min-h-10 rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-hover disabled:opacity-50"
          >
            Load starter template
          </button>
          <button
            type="button"
            disabled={readOnly || templateBusy}
            onClick={async () => {
              setTemplateBusy(true);
              setTemplateMsg(null);
              try {
                await removeTemplate({});
                setTemplateMsg("Unedited template items removed.");
              } finally {
                setTemplateBusy(false);
              }
            }}
            className="min-h-10 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-muted hover:bg-hover hover:text-ink disabled:opacity-50"
          >
            Remove template items
          </button>
        </div>
        {templateMsg && (
          <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
            {templateMsg}
          </p>
        )}
      </section>

      {/* Export / Import */}
      <section className="rounded-xl border border-line bg-card p-6">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Backup &amp; restore
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Export everything as JSON, or restore from a backup file (replaces current data).
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={readOnly || dataBusy}
            onClick={() => void handleExport()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-hover disabled:opacity-50"
          >
            <Download size={15} aria-hidden="true" />
            Export JSON
          </button>

          <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-hover">
            <Upload size={15} aria-hidden="true" />
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              disabled={readOnly || dataBusy}
              onChange={handleFileSelect}
              className="sr-only"
            />
          </label>
        </div>

        {importPayload && (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
            <p className="font-semibold text-ink">
              Replace all current data with {importFileName}?
            </p>
            <p className="mt-1 text-muted">
              This will wipe your current records and restore all items and cross-references from the backup.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={dataBusy}
                onClick={() => void handleConfirmImport()}
                className="min-h-9 rounded-lg bg-accent px-3 font-semibold text-white disabled:opacity-50"
              >
                {dataBusy ? "Importing..." : "Confirm replace"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportPayload(null);
                  setImportFileName(null);
                }}
                className="min-h-9 rounded-lg px-3 font-medium text-muted hover:bg-hover hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {dataMsg && (
          <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
            {dataMsg}
          </p>
        )}
        {dataError && (
          <p role="alert" className="mt-2 text-xs text-accent">
            {dataError}
          </p>
        )}
      </section>

      {/* Danger zone & Sign out */}
      <section className="rounded-xl border border-accent/25 bg-pastel-coral p-6">
        <h2 className="text-lg font-semibold tracking-tight text-accent">
          Danger zone
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Type <code className="rounded bg-sidebar px-1 font-mono">DELETE</code> to permanently erase all your tasks, goals, logs and cases.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={deleteText}
            disabled={readOnly || deleteBusy}
            onChange={(event) => setDeleteText(event.target.value)}
            placeholder="Type DELETE"
            aria-label="Type DELETE to confirm"
            className="h-10 w-40 rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
          />
          <HoldToConfirmButton
            disabled={readOnly || deleteBusy || deleteText.trim() !== "DELETE"}
            onConfirm={() => void handleDeleteAll()}
            overlayClassName="bg-black/25"
            title="Hold to permanently delete all your data"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Trash2 size={15} aria-hidden="true" />
            Hold to delete all data
          </HoldToConfirmButton>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-hover"
          >
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </section>
    </div>
  );
}
