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

const TABS: readonly { key: MindTab; label: string; shortLabel: string }[] = [
  { key: "manual", label: "Operating Manual", shortLabel: "Manual" },
  { key: "drops", label: "Behavior Data Drops", shortLabel: "Data Drops" },
  { key: "sherlock", label: "Sherlock", shortLabel: "Sherlock" },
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
    <div className="mx-auto w-full max-w-5xl space-y-3.5 sm:space-y-6">
      <header className="hidden border-b border-line pb-5 sm:block">
        <h1 className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-4xl">
          Mind &amp; Debug
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Your operating manual, objective data drops and Sherlock problem solving.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Mind & Debug sections"
        className="touch-pan-y grid w-full grid-cols-3 gap-1 overflow-x-auto rounded-xl border border-line bg-card p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:inline-flex sm:w-auto sm:p-1.5"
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
              className={`min-h-9 shrink-0 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium transition-colors sm:min-h-10 sm:px-4 sm:text-[14px] ${
                active
                  ? "bg-pastel-coral font-semibold text-accent"
                  : "text-muted hover:bg-hover/60 hover:text-ink"
              }`}
            >
              <span className="sm:hidden">{entry.shortLabel}</span>
              <span className="hidden sm:inline">{entry.label}</span>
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
