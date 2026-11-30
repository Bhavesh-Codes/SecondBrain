import { useNavigate } from "react-router";
import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { LogOut, UserRound } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { clearCache } from "../lib/cache";

export function AccountMenu() {
  const { signOut } = useAuthActions();
  const viewer = useQuery(api.users.viewer);
  const navigate = useNavigate();

  const initial = (viewer?.name ?? viewer?.email ?? "?")
    .slice(0, 1)
    .toUpperCase();

  async function handleSignOut() {
    // Never leave another account's snapshot in the local IndexedDB cache.
    await clearCache();
    await signOut();
    navigate("/today", { replace: true });
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-hover text-[13px] font-semibold text-ink">
          {viewer === undefined ? (
            <UserRound size={16} aria-hidden="true" />
          ) : (
            initial
          )}
        </span>
        <span className="hidden min-w-0 truncate text-xs text-muted lg:block">
          {viewer?.email ?? ""}
        </span>
      </div>
      <button
        type="button"
        onClick={() => void handleSignOut()}
        className="grid size-10 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
