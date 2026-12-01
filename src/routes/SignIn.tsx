import { useId, useState, type FormEvent } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { Logo } from "../components/Logo";

type Mode = "signIn" | "signUp";

function friendlyError(error: unknown, mode: Mode): string {
  const message = error instanceof Error ? error.message : "";
  if (/already exists/i.test(message)) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (/too many/i.test(message)) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (/invalid password|invalid credentials|invalid account/i.test(message)) {
    return "Incorrect email or password.";
  }
  return mode === "signUp"
    ? "Could not create your account. Use a valid email and at least 6 characters for the password."
    : "Could not sign in. Check your email and password.";
}

export default function SignIn() {
  const { signIn } = useAuthActions();
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Enter your email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);
    try {
      await signIn("password", {
        email: cleanEmail,
        password,
        flow: mode === "signUp" ? "signUp" : "signIn",
      });
    } catch (caught) {
      setError(friendlyError(caught, mode));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-safe flex min-h-dvh flex-col bg-surface px-4 py-12">
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center text-center">
            <Logo />
            <h1 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">
              A private discipline system
            </h1>
            <p className="mt-1 text-[14px] text-muted">
              Sign in or create an account to open your workspace.
            </p>
          </div>

          <div className="mt-7 rounded-xl border border-line bg-card p-6">
            <div
              className="grid grid-cols-2 rounded-lg bg-sidebar p-1"
              role="tablist"
              aria-label="Account access"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signIn"}
                onClick={() => switchMode("signIn")}
                className={`min-h-10 rounded-md text-[14px] font-medium transition-colors ${
                  mode === "signIn"
                    ? "bg-card text-ink shadow-xs font-semibold"
                    : "text-muted hover:text-ink"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signUp"}
                onClick={() => switchMode("signUp")}
                className={`min-h-10 rounded-md text-[14px] font-medium transition-colors ${
                  mode === "signUp"
                    ? "bg-card text-ink shadow-xs font-semibold"
                    : "text-muted hover:text-ink"
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor={emailId}
                  className="block text-[13px] font-medium text-muted"
                >
                  Email
                </label>
                <input
                  id={emailId}
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={busy}
                  className="h-11 w-full rounded-md border border-line bg-card px-3 text-[15px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={passwordId}
                  className="block text-[13px] font-medium text-muted"
                >
                  Password
                </label>
                <input
                  id={passwordId}
                  type="password"
                  autoComplete={
                    mode === "signUp" ? "new-password" : "current-password"
                  }
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={busy}
                  className="h-11 w-full rounded-md border border-line bg-card px-3 text-[15px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                  placeholder="At least 6 characters"
                  aria-describedby={error ? errorId : undefined}
                />
              </div>

              {error && (
                <p
                  id={errorId}
                  role="alert"
                  className="flex items-start gap-2 rounded-md bg-accent-soft px-3 py-2.5 text-[13px] leading-5 text-accent"
                >
                  <AlertCircle
                    size={15}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                )}
                {mode === "signUp" ? "Create account" : "Sign in"}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-[13px] text-muted">
            Any email can sign up. Your data is private to your account.
          </p>
        </div>
      </div>
    </div>
  );
}
