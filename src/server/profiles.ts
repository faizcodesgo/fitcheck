import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { codeforcesItems, codeforcesSchema, leetcodeItems, leetcodeSchema } from "@/lib/profiles/competitive";
import { githubItems, githubRepoSchema, githubUserSchema } from "@/lib/profiles/github";
import { linkedinItems } from "@/lib/profiles/linkedin";
import { portfolioItems } from "@/lib/profiles/portfolio";
import type { ProfileItem, ProfileKind } from "@/lib/profiles/types";
import { db } from "./db";
import { HttpError } from "./errors";
import { fetchPublicPage } from "./safe-fetch";
import { enforceLimit, track } from "./usage";

const TIMEOUT = 10_000;

async function getJson(url: string, init: RequestInit = {}): Promise<{ status: number; body: unknown; headers: Headers }> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) }).catch(() => {
    throw new HttpError(504, "That site didn't respond in time. Try again in a minute.");
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body, headers: res.headers };
}

async function fromGithub(handle: string): Promise<ProfileItem[]> {
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "FitCheck" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const user = await getJson(`https://api.github.com/users/${encodeURIComponent(handle)}`, { headers });
  if (user.status === 404) throw new HttpError(404, `No GitHub user called "${handle}". Check the spelling (it's the part after github.com/).`);
  if (user.status === 403 || user.status === 429) {
    const reset = Number(user.headers.get("x-ratelimit-reset"));
    const mins = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60_000)) : 60;
    throw new HttpError(429, `GitHub allows 60 lookups an hour per network, and this one has used them up (shared college Wi-Fi does this). Try again in about ${mins} min.`, { retryInMinutes: mins });
  }
  if (user.status !== 200) throw new HttpError(502, "GitHub didn't answer properly. Try again shortly.");
  const repos = await getJson(`https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=100&sort=pushed`, { headers });
  return githubItems(githubUserSchema.parse(user.body), z.array(githubRepoSchema).parse(repos.status === 200 ? repos.body : []));
}

const LEETCODE_QUERY = `query p($u: String!) {
  matchedUser(username: $u) { username submitStatsGlobal { acSubmissionNum { difficulty count } } }
  userContestRanking(username: $u) { rating topPercentage attendedContestsCount }
}`;

async function fromLeetcode(handle: string): Promise<ProfileItem[]> {
  // LeetCode has no official API; this is the public GraphQL its own profile page uses.
  const res = await getJson("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", referer: "https://leetcode.com", "user-agent": "FitCheck" },
    body: JSON.stringify({ query: LEETCODE_QUERY, variables: { u: handle } }),
  });
  const parsed = leetcodeSchema.safeParse(res.body);
  if (!parsed.success) throw new HttpError(502, "LeetCode changed how its profile data works, so this import is temporarily broken. Add your count to your resume by hand.");
  const items = leetcodeItems(parsed.data);
  if (!items) throw new HttpError(404, `No LeetCode user called "${handle}".`);
  if (items.length === 0) throw new HttpError(422, "That LeetCode profile has no solved problems yet.");
  return items;
}

async function fromCodeforces(handle: string): Promise<ProfileItem[]> {
  const res = await getJson(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`);
  if (res.status === 400) throw new HttpError(404, `No Codeforces user called "${handle}".`);
  const parsed = codeforcesSchema.safeParse(res.body);
  if (!parsed.success) throw new HttpError(502, "Codeforces didn't answer properly. Try again shortly.");
  const items = codeforcesItems(parsed.data);
  if (items.length === 0) throw new HttpError(422, "That Codeforces account has no rating yet. Take part in a rated contest first.");
  return items;
}

async function fromPortfolio(url: string): Promise<ProfileItem[]> {
  const page = await fetchPublicPage(url);
  return portfolioItems(page.url, page.html);
}

/** Keeps the student's earlier ticks when they re-import, so a refresh doesn't undo their choices. */
function mergeTicks(fresh: ProfileItem[], previous: ProfileItem[] | null): ProfileItem[] {
  if (!previous) return fresh;
  const was = new Map(previous.map((p) => [p.id, p.include]));
  return fresh.map((f) => (was.has(f.id) ? { ...f, include: was.get(f.id)! } : f));
}

async function store(userId: string, kind: ProfileKind, handle: string, items: ProfileItem[]) {
  const prev = await db.profileSource.findUnique({ where: { userId_kind: { userId, kind } }, select: { items: true } });
  const merged = mergeTicks(items, (prev?.items as unknown as ProfileItem[]) ?? null);
  const json = merged as unknown as Prisma.InputJsonValue;
  await db.profileSource.upsert({
    where: { userId_kind: { userId, kind } },
    create: { userId, kind, handle, items: json },
    update: { handle, items: json, fetchedAt: new Date() },
  });
  await track("PROFILE_IMPORT", userId);
  return merged;
}

export async function importHandle(userId: string, kind: Exclude<ProfileKind, "LINKEDIN_PDF">, handle: string) {
  await enforceLimit("PROFILE_IMPORT", userId);
  const items =
    kind === "GITHUB" ? await fromGithub(handle) : kind === "LEETCODE" ? await fromLeetcode(handle) : kind === "CODEFORCES" ? await fromCodeforces(handle) : await fromPortfolio(handle);
  return store(userId, kind, handle, items);
}

export async function importLinkedinText(userId: string, text: string) {
  await enforceLimit("PROFILE_IMPORT", userId);
  if (!/linkedin/i.test(text) && !/\b(Experience|Top Skills)\b/.test(text))
    throw new HttpError(422, "That doesn't look like a LinkedIn PDF. On your LinkedIn profile, click More, then Save to PDF, and upload that file.");
  const items = linkedinItems(text);
  if (items.length === 0) throw new HttpError(422, "We couldn't find any experience, skills or education in that PDF.");
  return store(userId, "LINKEDIN_PDF", "LinkedIn PDF", items);
}

export async function setItemIncluded(userId: string, kind: ProfileKind, itemId: string, include: boolean) {
  const src = await db.profileSource.findUnique({ where: { userId_kind: { userId, kind } } });
  if (!src) throw new HttpError(404, "Import that profile first.");
  const items = (src.items as unknown as ProfileItem[]).map((i) => (i.id === itemId ? { ...i, include } : i));
  await db.profileSource.update({ where: { id: src.id }, data: { items: items as unknown as Prisma.InputJsonValue } });
}

export async function removeProfile(userId: string, kind: ProfileKind) {
  await db.profileSource.deleteMany({ where: { userId, kind } });
}

export function listProfiles(userId: string) {
  return db.profileSource.findMany({ where: { userId }, orderBy: { fetchedAt: "desc" } });
}
