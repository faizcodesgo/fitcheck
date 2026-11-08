export const THEME_COOKIE = "fc-theme";
export type Theme = "light" | "dark";

/** Light is the default; dark is remembered for a year in a cookie the server reads before painting. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  const maxAge = theme === "dark" ? 60 * 60 * 24 * 365 : 0;
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${maxAge}; samesite=lax`;
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
