import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router";
import {
  AuthLoading,
  Authenticated,
  Unauthenticated,
} from "convex/react";
import { AppShell } from "./components/AppShell";
import { Logo } from "./components/Logo";
import Today from "./routes/Today";
import SignIn from "./routes/SignIn";
import { watchSystemTheme } from "./lib/theme";

const Weekly = lazy(() => import("./routes/Weekly"));
const Goals = lazy(() => import("./routes/Goals"));
const Mind = lazy(() => import("./routes/Mind"));
const Settings = lazy(() => import("./routes/Settings"));

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface">
      <div className="animate-pulse">
        <Logo />
      </div>
    </div>
  );
}

function ShellRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/today" replace />} />
        <Route path="/today" element={<Today />} />
        <Route path="/weekly" element={<Weekly />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/mind" element={<Mind />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/today" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  useEffect(() => watchSystemTheme(), []);

  // Weekly, Goals and Mind load lazily, then prefetch when the browser is idle.
  useEffect(() => {
    const prefetch = () => {
      void import("./routes/Weekly");
      void import("./routes/Goals");
      void import("./routes/Mind");
      void import("./routes/Settings");
    };
    const idleWindow = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (idleWindow.requestIdleCallback) {
      const handle = idleWindow.requestIdleCallback(prefetch, {
        timeout: 2500,
      });
      return () => idleWindow.cancelIdleCallback?.(handle);
    }
    const handle = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <Suspense fallback={<Splash />}>
      <AuthLoading>
        <Splash />
      </AuthLoading>
      <Unauthenticated>
        <SignIn />
      </Unauthenticated>
      <Authenticated>
        <ShellRoutes />
      </Authenticated>
    </Suspense>
  );
}
