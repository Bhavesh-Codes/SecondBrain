import { useConvexConnectionState } from "convex/react";

export function ConnectionIndicator() {
  const state = useConvexConnectionState();

  const online = state.isWebSocketConnected;
  const label = online
    ? "Connected"
    : state.hasEverConnected
      ? "Reconnecting"
      : "Connecting";

  return (
    <span
      className="flex items-center gap-1.5 text-xs text-muted"
      role="status"
      aria-live="polite"
      title={online ? "Connected to the server" : `${label} to the server`}
    >
      <span
        className={`size-2 rounded-full ${
          online ? "bg-emerald-500" : "animate-pulse bg-amber-500"
        }`}
        aria-hidden="true"
      />
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}
