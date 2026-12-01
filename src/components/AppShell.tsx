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

const NAV_ITEMS = [
  { to: "/today", label: "Today", Icon: Sun },
  { to: "/weekly", label: "Weekly", Icon: CalendarRange },
  { to: "/goals", label: "Goals", Icon: Target },
  { to: "/mind", label: "Mind", Icon: Brain },
] as const;

function navLinkClass({ isActive }: { isActive: boolean }) {
  return [
    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
    isActive
      ? "bg-accent-soft text-accent dark:bg-accent/10"
      : "text-muted hover:bg-hover hover:text-ink",
  ].join(" ");
}

function RouteFallback() {
  return (
    <div className="mx-auto w-full max-w-3xl animate-pulse space-y-3">
      <div className="h-7 w-40 rounded-md bg-hover" />
      <div className="h-4 w-64 rounded-md bg-hover" />
      <div className="mt-6 h-56 rounded-xl bg-hover" />
    </div>
  );
}

export function AppShell() {
  // Creates the built-in settings row on the first live sync.
  const { data: settings, isLive } = useSettings();
  const [messUpOpen, setMessUpOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-sidebar lg:flex">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3 py-3" aria-label="Primary">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={navLinkClass}>
              <Icon size={18} strokeWidth={2} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
          <NavLink to="/settings" className={navLinkClass}>
            <SettingsIcon size={18} strokeWidth={2} aria-hidden="true" />
            Settings
          </NavLink>
        </nav>
        <div className="border-t border-line p-3">
          <AccountMenu />
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col lg:pl-60">
        <header className="pt-safe sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 lg:px-8">
            <div className="lg:hidden">
              <Logo />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Link
                to="/settings"
                className="hidden min-h-9 items-center gap-1.5 rounded-lg border border-line bg-sidebar px-2.5 text-xs font-medium text-muted hover:bg-hover hover:text-ink sm:inline-flex"
                title="Wake-up time"
              >
                <AlarmClock size={13} aria-hidden="true" />
                <span className="tabular-nums">
                  {settings?.wakeUpTime ?? "06:00"}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMessUpOpen(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 dark:bg-accent/15"
              >
                <ShieldAlert size={14} aria-hidden="true" />
                <span className="hidden sm:inline">When you mess up</span>
                <span className="sm:hidden">Mess up</span>
              </button>
              <ConnectionIndicator />
              <div className="flex items-center gap-1 lg:hidden">
                <Link
                  to="/settings"
                  className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
                  aria-label="Settings"
                  title="Settings"
                >
                  <SettingsIcon size={18} aria-hidden="true" />
                </Link>
                <AccountMenu />
              </div>
            </div>
          </div>
        </header>

        <ConnectionBanner />

        <main className="flex-1 px-4 pt-5 pb-24 lg:px-8 lg:pt-8 lg:pb-10">
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur lg:hidden"
        aria-label="Primary"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                  isActive ? "text-accent" : "text-muted hover:text-ink",
                ].join(" ")
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={21}
                    strokeWidth={isActive ? 2.4 : 2}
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
