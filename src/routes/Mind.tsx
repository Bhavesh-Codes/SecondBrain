import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useCachedQuery } from "../hooks/useCachedQuery";
import { useClock } from "../hooks/useClock";
import { useSettings } from "../hooks/useSettings";
import { browserTimeZone, todayInTimeZone } from "../lib/dates";
import { OperatingManualTab } from "../components/mind/OperatingManualTab";
import { DataDropsTab } from "../components/mind/DataDropsTab";
import { SherlockTab } from "../components/mind/SherlockTab";

type MindTab = "manual" | "drops" | "sherlock";
const TAB_STORAGE_KEY = "brain-mind-tab";

const TABS: readonly { key: MindTab; label: string }[] = [
  { key: "manual", label: "Operating Manual" },
  { key: "drops", label: "Behavior Data Drops" },
  { key: "sherlock", label: "Sherlock" },
];

function readSavedTab(): MindTab {
  try {
    const saved = localStorage.getItem(TAB_STORAGE_KEY);
    if (saved === "manual" || saved === "drops" || saved === "sherlock") {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return "manual";
}

export default function Mind() {
  const location = useLocation();
  const routeState = location.state as
    | { tab?: MindTab; problemId?: string }
    | null;

  const [tab, setTab] = useState<MindTab>(() => routeState?.tab ?? readSavedTab());
  const [selectedProblemId, setSelectedProblemId] = useState<string | null>(
    () => routeState?.problemId ?? null,
  );

  useEffect(() => {
    if (routeState?.tab) {
      setTab(routeState.tab);
    }
    if (routeState?.problemId) {
      setSelectedProblemId(routeState.problemId);
    }
  }, [routeState?.tab, routeState?.problemId]);

  useEffect(() => {
    try {
      localStorage.setItem(TAB_STORAGE_KEY, tab);
    } catch {
      // Ignore storage access errors.
    }
  }, [tab]);

  const { data: settings } = useSettings();
  const now = useClock();
  const timezone = settings?.timezone ?? browserTimeZone();
  const today = todayInTimeZone(timezone, now);
  const { data: bundle, isLive } = useCachedQuery(api.mind.mindBundle, {});
  const readOnly = !isLive;

  const generateUploadUrl = useMutation(api.mind.generateUploadUrl);
  const addManualItem = useMutation(api.mind.addManualItem);
  const updateManualItem = useMutation(api.mind.updateManualItem);
  const toggleManualPurpose = useMutation(api.mind.toggleManualPurpose);
  const removeManualItem = useMutation(api.mind.removeManualItem);
  const addDataDrop = useMutation(api.mind.addDataDrop);
  const removeDataDrop = useMutation(api.mind.removeDataDrop);
  const investigateDataDrop = useMutation(api.mind.investigateDataDrop);
  const addProblem = useMutation(api.mind.addProblem);
  const updateProblem = useMutation(api.mind.updateProblem);
  const removeProblem = useMutation(api.mind.removeProblem);
  const promoteProblemToRule = useMutation(api.mind.promoteProblemToRule);

  if (bundle === undefined) {
    return <MindSkeleton />;
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Mind & Debug</h1>
        <p className="mt-0.5 text-sm text-muted">
          Your operating manual, objective data drops and Sherlock problem solving.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Mind & Debug sections"
        className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-card p-1.5"
      >
        {TABS.map((entry) => {
          const active = tab === entry.key;
          return (
            <button
              key={entry.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(entry.key)}
              className={`min-h-10 flex-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? "bg-accent-soft text-accent dark:bg-accent/15"
                  : "text-muted hover:bg-hover hover:text-ink"
              }`}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      {tab === "manual" && (
        <OperatingManualTab
          items={bundle.manualItems}
          readOnly={readOnly}
          onGenerateUploadUrl={() => generateUploadUrl({})}
          onAdd={(input) => addManualItem(input)}
          onUpdate={(id, text, url, category) =>
            updateManualItem({ id, text, url, category })
          }
          onTogglePurpose={(id) => toggleManualPurpose({ id })}
          onRemove={(id) => removeManualItem({ id })}
        />
      )}

      {tab === "drops" && (
        <DataDropsTab
          drops={bundle.dataDrops}
          today={today}
          readOnly={readOnly}
          onAdd={(date, text) => addDataDrop({ date, text })}
          onRemove={(id) => removeDataDrop({ id })}
          onInvestigate={async (id) => {
            const problemId = await investigateDataDrop({ id });
            setSelectedProblemId(problemId);
            setTab("sherlock");
          }}
        />
      )}

      {tab === "sherlock" && (
        <SherlockTab
          problems={bundle.problems}
          selectedProblemId={selectedProblemId}
          readOnly={readOnly}
          onAdd={(draft) => addProblem(draft)}
          onUpdate={(id, patch) => updateProblem({ id, ...patch })}
          onRemove={(id) => removeProblem({ id })}
          onPromote={(id) => promoteProblemToRule({ id })}
        />
      )}
    </div>
  );
}

function MindSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="h-8 w-44 animate-pulse rounded-lg bg-sidebar" />
      <div className="h-12 animate-pulse rounded-xl bg-sidebar" />
      <div className="h-56 animate-pulse rounded-xl bg-sidebar" />
      <div className="h-48 animate-pulse rounded-xl bg-sidebar" />
    </div>
  );
}
