import { Suspense, useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import {
  AlarmClock,
  Brain,
  CalendarRange,
  Settings as SettingsIcon,
  ShieldAlert,
  Sun,
  Target,
} from "lucide-react";
import { Logo } from "./Logo";
import { ConnectionIndicator } from "./ConnectionIndicator";
import { ConnectionBanner } from "./ConnectionBanner";
import { AccountMenu } from "./AccountMenu";
import { MessUpModal } from "./MessUpModal";
import { useSettings } from "../hooks/useSettings";
import { DEFAULT_MESS_UP_SCRIPT } from "../lib/config";
import { formatTime12h } from "../lib/dates";

const NAV_ITEMS = [
  { to: "/today", label: "Today", Icon: Sun },
  { to: "/weekly", label: "Weekly", Icon: CalendarRange },
  { to: "/goals", label: "Goals", Icon: Target },
  { to: "/mind", label: "Mind", Icon: Brain },
] as const;

function topNavLinkClass({ isActive }: { isActive: boolean }) {
  return [
    "relative inline-flex h-14 items-center gap-2 px-2 text-[14px] font-medium transition-colors whitespace-nowrap",
    isActive
      ? "text-ink font-semibold after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:bg-accent"
      : "text-muted hover:text-ink",
  ].join(" ");
}

function RouteFallback() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse space-y-6">
      <div className="h-9 w-44 rounded bg-sidebar" />
      <div className="h-px bg-line" />
      <div className="h-64 rounded bg-sidebar/70" />
    </div>
  );
}

export function AppShell() {
  // Creates the built-in settings row on the first live sync.
  const { data: settings, isLive } = useSettings();
  const [messUpOpen, setMessUpOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <header className="pt-safe sticky top-0 z-30 border-b border-line bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-10">
          <Link to="/today" className="shrink-0" aria-label="BRAIN home">
            <Logo />
          </Link>

          <nav
            className="hidden items-center gap-4 lg:flex"
            aria-label="Primary"
          >
            {NAV_ITEMS.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} className={topNavLinkClass}>
                {({ isActive }) => (
                  <>
                    <Icon
                      size={16}
                      strokeWidth={isActive ? 2.25 : 1.85}
                      className={isActive ? "text-accent" : ""}
                      aria-hidden="true"
                    />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link
              to="/settings"
              className="hidden min-h-9 items-center gap-1.5 px-2 text-[13px] font-medium text-muted transition-colors hover:text-ink sm:inline-flex"
              title="Wake-up time"
            >
              <AlarmClock size={14} aria-hidden="true" />
              <span className="tabular-nums">
                {formatTime12h(settings?.wakeUpTime ?? "06:00")}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMessUpOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-accent/35 bg-accent-soft px-3 text-[13px] font-semibold text-accent transition-colors hover:bg-accent/15"
            >
              <ShieldAlert size={14} aria-hidden="true" />
              <span className="hidden sm:inline">When you mess up</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <span className="hidden h-4 w-px bg-line sm:block" aria-hidden="true" />

            <ConnectionIndicator />

            <Link
              to="/settings"
              className="grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
              aria-label="Settings"
              title="Settings"
            >
              <SettingsIcon size={17} aria-hidden="true" />
            </Link>

            <AccountMenu />
          </div>
        </div>
      </header>

      <ConnectionBanner />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </main>

      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
        aria-label="Primary"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] font-medium transition-colors",
                  isActive ? "text-accent font-semibold" : "text-muted hover:text-ink",
                ].join(" ")
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <MessUpModal
        open={messUpOpen}
        initialScript={settings?.messUpScript ?? DEFAULT_MESS_UP_SCRIPT}
        readOnly={!isLive}
        onClose={() => setMessUpOpen(false)}
      />
    </div>
  );
}
