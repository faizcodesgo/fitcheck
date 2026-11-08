const DAY_MONTH = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** "3 Nov". Fixed to IST so the server and browser print the same thing. */
export function shortDate(iso: string | Date): string {
  return DAY_MONTH.format(typeof iso === "string" ? new Date(iso) : iso);
}

export function longDate(iso: string | Date): string {
  return DAY_MONTH_YEAR.format(typeof iso === "string" ? new Date(iso) : iso);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "just now", "4 min ago", "2 h ago", "3 days ago". */
export function ago(iso: string, now: number): string {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return plural(Math.round(hours / 24), "day") + " ago";
}

/** yyyy-mm-dd for <input type="date">, in IST. */
export function isoDay(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}
