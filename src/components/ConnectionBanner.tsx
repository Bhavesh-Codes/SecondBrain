import { useConvexConnectionState } from "convex/react";
import { CloudOff } from "lucide-react";

export function ConnectionBanner() {
  const state = useConvexConnectionState();
  if (state.isWebSocketConnected) {
    return null;
  }
  const firstConnect = !state.hasEverConnected;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-400 lg:px-8"
    >
      <CloudOff size={14} aria-hidden="true" />
      {firstConnect
        ? "Connecting — showing saved data until the server responds. Changes are paused."
        : "Offline — showing the last synced data. Changes are paused."}
    </div>
  );
}
