import { useConvexConnectionState } from "convex/react";

export function ConnectionIndicator() {
  const state = useConvexConnectionState();

  const online = state.isWebSocketConnected;
  const label = online
    ? "Synced"
    : state.hasEverConnected
      ? "Reconnecting"
      : "Connecting";

  return (
    <span
      className="flex items-center gap-1.5 text-[13px] text-muted"
      role="status"
      aria-live="polite"
      title={online ? "Connected to the server" : `${label} to the server`}
    >
      <span
        className={`size-2 rounded-full ${
          online ? "bg-emerald-600 dark:bg-emerald-400" : "animate-pulse bg-amber-500"
        }`}
        aria-hidden="true"
      />
      <span className="hidden md:inline">{label}</span>
    </span>
  );
}
