import { Suspense } from "react";
import { NavLink, Outlet } from "react-router";
import { Brain, CalendarRange, Sun, Target } from "lucide-react";
import { Logo } from "./Logo";
import { ConnectionIndicator } from "./ConnectionIndicator";
import { ConnectionBanner } from "./ConnectionBanner";
import { AccountMenu } from "./AccountMenu";
import { useSettings } from "../hooks/useSettings";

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
  useSettings();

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
            <div className="ml-auto flex items-center gap-1">
              <ConnectionIndicator />
              <div className="lg:hidden">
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
    </div>
  );
}
