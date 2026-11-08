import { ApiError, GoogleGenAI } from "@google/genai";
import type { OpeningFilters } from "@/lib/openings/filters";
import type { Opening } from "@/lib/openings/normalise";
import { QuotaError } from "./gemini";
import { fetchPublicPage } from "./safe-fetch";

/** The free tier gives this key no search-grounding quota at all; once refused, don't retry until Google's daily reset. */
let refusedUntil = 0;

function nextPacificMidnight(): number {
  const now = new Date();
  const pacific = new Date(now.toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const offset = now.getTime() - pacific.getTime();
  const midnight = new Date(pacific);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() + offset;
}

/** Opens a link the model returned. Goes through the SSRF-safe fetcher, since the URL isn't ours. */
async function isLive(url: string): Promise<string | null> {
  try {
    const page = await fetchPublicPage(url);
    // Closed postings usually redirect to a generic careers page.
    return /\/(careers|jobs)\/?$/i.test(page.url.pathname) ? null : page.url.toString();
  } catch {
    return null;
  }
}

/**
 * Asks Gemini with Google Search grounding for openings beyond the public boards, then opens every
 * link and keeps only the ones that load. Throws QuotaError when the key has no grounding quota.
 */
export async function searchWebOpenings(trackName: string, f: OpeningFilters): Promise<Opening[]> {
  if (Date.now() < refusedUntil) throw new QuotaError();
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const kind = f.roleType === "internship" ? "internship" : "entry-level / new-graduate full-time";
  const where = f.location === "remote" ? "remote roles open to India" : f.location === "india" ? "India" : f.location;
  const prompt = `Find up to 8 currently open ${kind} software or engineering roles at ${trackName} companies in ${where}, posted in the last ${f.withinDays} days.
Only list postings you found in search results. One per line, exactly: Company | Role | Location | direct posting URL`;
  let text: string;
  try {
    const res = await ai.models.generateContent({ model: "gemini-flash-latest", contents: prompt, config: { tools: [{ googleSearch: {} }], abortSignal: AbortSignal.timeout(20_000) } });
    text = res.text ?? "";
  } catch (err) {
    if (err instanceof ApiError && err.status === 429) {
      refusedUntil = nextPacificMidnight();
      throw new QuotaError();
    }
    throw err;
  }
  const rows = text
    .split("\n")
    .map((l) => l.split("|").map((p) => p.trim()))
    .filter((p) => p.length >= 4 && /^https?:\/\//.test(p[3] ?? ""));
  const verified = await Promise.all(rows.slice(0, 8).map(async ([company, role, location, url]) => ({ company: company!, role: role!, location: location!, live: await isLive(url!) })));
  return verified
    .filter((v) => v.live)
    .map((v) => ({
      id: `web:${Buffer.from(v.live!).toString("base64url").slice(0, 40)}`,
      company: v.company,
      role: v.role,
      location: v.location,
      url: v.live!,
      postedAt: null,
      dateKind: "posted" as const,
      source: `Google Search · ${new URL(v.live!).host}`,
      description: null,
    }));
}
