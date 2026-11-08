import type { Prisma } from "@/generated/prisma/client";
import { TRACK_BY_ID } from "@/lib/builder/tracks";
import { boardsFor, OFFICIAL_PORTALS, type Board } from "@/lib/openings/boards";
import { filterKey, filterOpenings, type OpeningFilters } from "@/lib/openings/filters";
import { ashbyListSchema, fromAshby, fromGreenhouse, fromLever, greenhouseListSchema, htmlToText, leverListSchema, type Opening } from "@/lib/openings/normalise";
import { findSkills } from "@/lib/skills/normalise";
import { db } from "./db";
import { HttpError } from "./errors";
import { aiAvailable, QuotaError } from "./gemini";
import { createJob } from "./jobs";
import { searchWebOpenings } from "./web-search";
import { enforceLimit, track } from "./usage";

const BOARD_TTL = 20 * 60 * 1000;
const SEARCH_TTL = 30 * 60 * 1000;
const MAX_RESULTS = 40;

export interface ScoredOpening extends Opening {
  /** Share of the skills named in the posting that the student's resume also names; null if the posting names none. */
  fit: number | null;
  checkedAt: string;
}

export interface OpeningsResult {
  openings: ScoredOpening[];
  fetchedAt: string;
  boardsChecked: number;
  boardsFailed: string[];
  web: "used" | "quota" | "unavailable" | "failed";
  portals: { name: string; url: string }[];
  resumeLabel: string | null;
}

const boardCache = new Map<string, { at: number; openings: Opening[] }>();

async function fetchBoard(b: Board): Promise<Opening[]> {
  const key = `${b.kind}:${b.slug}`;
  const hit = boardCache.get(key);
  if (hit && Date.now() - hit.at < BOARD_TTL) return hit.openings;
  const url =
    b.kind === "greenhouse"
      ? `https://boards-api.greenhouse.io/v1/boards/${b.slug}/jobs`
      : b.kind === "lever"
        ? `https://api.lever.co/v0/postings/${b.slug}?mode=json`
        : `https://api.ashbyhq.com/posting-api/job-board/${b.slug}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { "user-agent": "FitCheck" } });
  if (!res.ok) throw new Error(`${b.company} board answered ${res.status}`);
  const json: unknown = await res.json();
  const openings =
    b.kind === "greenhouse" ? fromGreenhouse(b, greenhouseListSchema.parse(json)) : b.kind === "lever" ? fromLever(b, leverListSchema.parse(json)) : fromAshby(b, ashbyListSchema.parse(json));
  boardCache.set(key, { at: Date.now(), openings });
  return openings;
}

async function greenhouseDescription(o: Opening): Promise<string | null> {
  const [, slug, id] = o.id.split(":");
  const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs/${id}`, { signal: AbortSignal.timeout(8_000) }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as { content?: string } | null;
  return body?.content ? htmlToText(body.content).slice(0, 12_000) : null;
}

function quickFit(o: Opening, resumeSkills: Set<string>): number | null {
  const wanted = findSkills(`${o.role}\n${o.description ?? ""}`);
  if (wanted.size === 0) return null;
  let have = 0;
  for (const k of wanted) if (resumeSkills.has(k)) have++;
  return Math.round((have / wanted.size) * 100);
}

async function bestResume(userId: string) {
  const best = await db.match.findFirst({ where: { userId }, orderBy: { score: "desc" }, select: { resume: { select: { label: true, rawText: true } } } });
  if (best) return best.resume;
  return db.resume.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { label: true, rawText: true } });
}

async function runSearch(userId: string, f: OpeningFilters): Promise<OpeningsResult> {
  const boards = boardsFor(f.track);
  const settled = await Promise.allSettled(boards.map(fetchBoard));
  const boardsFailed = boards.filter((_, i) => settled[i]!.status === "rejected").map((b) => b.company);
  const all = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  const now = new Date();
  let found = filterOpenings(all, f, now).slice(0, MAX_RESULTS);

  let web: OpeningsResult["web"] = "unavailable";
  if (aiAvailable()) {
    try {
      const extra = await searchWebOpenings(TRACK_BY_ID.get(f.track)!.name, f);
      const known = new Set(found.map((o) => o.url));
      found = [...found, ...filterOpenings(extra, f, now).filter((o) => !known.has(o.url))].slice(0, MAX_RESULTS);
      web = "used";
    } catch (err) {
      web = err instanceof QuotaError ? "quota" : "failed";
    }
  }

  // Greenhouse listings carry no description; fetch it for the top results so the fit is meaningful.
  await Promise.all(found.filter((o) => o.id.startsWith("gh:") && !o.description).slice(0, 15).map(async (o) => (o.description = await greenhouseDescription(o))));

  const resume = await bestResume(userId);
  const skills = resume ? findSkills(resume.rawText) : new Set<string>();
  const checkedAt = now.toISOString();
  const openings = found
    .map((o) => ({ ...o, description: o.description, fit: resume ? quickFit(o, skills) : null, checkedAt }))
    .sort((a, b) => (b.fit ?? -1) - (a.fit ?? -1));

  return { openings, fetchedAt: checkedAt, boardsChecked: boards.length, boardsFailed, web, portals: OFFICIAL_PORTALS[f.track] ?? [], resumeLabel: resume?.label ?? null };
}

/** Cached per user and filter set for 30 minutes, so flipping filters back and forth doesn't refetch. */
export async function searchOpenings(userId: string, f: OpeningFilters, fresh = false): Promise<OpeningsResult> {
  const queryKey = filterKey(f);
  if (!fresh) {
    const cached = await db.openingSearch.findFirst({ where: { userId, queryKey, createdAt: { gte: new Date(Date.now() - SEARCH_TTL) } }, orderBy: { createdAt: "desc" } });
    if (cached) return cached.results as unknown as OpeningsResult;
  }
  await enforceLimit("OPENINGS_SEARCH", userId);
  const result = await runSearch(userId, f);
  // Descriptions stay in the cached results: saving an opening to the tracker needs them.
  await db.openingSearch.create({ data: { userId, queryKey, results: result as unknown as Prisma.InputJsonValue, usedWeb: result.web === "used" } });
  await db.openingSearch.deleteMany({ where: { userId, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
  await track("OPENINGS_SEARCH", userId);
  return result;
}

/** Saves an opening from the student's own recent search results: the client sends only the id. */
export async function saveOpening(userId: string, openingId: string, resumeId: string | null) {
  const searches = await db.openingSearch.findMany({ where: { userId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, orderBy: { createdAt: "desc" }, take: 20 });
  const opening = searches.flatMap((s) => (s.results as unknown as OpeningsResult).openings).find((o) => o.id === openingId);
  if (!opening) throw new HttpError(404, "That opening isn't in your recent results any more. Search again.");
  const existing = await db.job.findFirst({ where: { userId, sourceUrl: opening.url }, select: { id: true } });
  if (existing) return { id: existing.id, created: false, notice: null };
  const description = opening.description ?? (opening.id.startsWith("gh:") ? await greenhouseDescription(opening) : null);
  if (!description || description.length < 200) throw new HttpError(422, "This posting has no description we can read. Open it, copy the job description and add it under New match.");
  const job = await createJob(userId, { company: opening.company, role: opening.role, text: description, sourceUrl: opening.url, resumeId });
  await track("OPENING_SAVED", userId);
  return { id: job.id, created: true, notice: job.notice };
}
