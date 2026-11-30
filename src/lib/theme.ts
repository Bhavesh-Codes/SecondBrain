export type { Theme } from "./config";
import type { Theme } from "./config";

const THEME_KEY = "brain-theme";

export function getSavedTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme: Theme): void {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme === "dark" || (theme === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage unavailable: the theme still applies for this session.
  }
}

/** Re-applies a "system" theme when the OS preference changes. */
export function watchSystemTheme(): () => void {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const listener = () => {
    if (getSavedTheme() === "system") {
      applyTheme("system");
    }
  };
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
