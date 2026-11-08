"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, currentTheme, type Theme } from "@/client/theme";
import { ThemeIcon } from "@/components/ui/icons";

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Theme lives on <html data-theme>; every toggle on the page reads it from there. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as const);
  const set = (t: Theme) => {
    applyTheme(t);
    listeners.forEach((l) => l());
  };
  return [theme, set];
}

export function ThemeButton() {
  const [theme, setTheme] = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button className="top-btn" type="button" onClick={() => setTheme(next)} aria-label={`Theme: ${theme}. Switch to ${next}.`}>
      <ThemeIcon />
      <span className="lbl">{theme === "dark" ? "Dark" : "Light"}</span>
    </button>
  );
}
