import { z } from "zod";
import { skillLabel } from "@/lib/skills/dictionary";
import { normaliseSkill } from "@/lib/skills/normalise";
import type { ProfileItem } from "./types";

export const githubUserSchema = z.object({
  login: z.string(),
  name: z.string().nullable().optional(),
  html_url: z.string(),
  public_repos: z.number(),
  bio: z.string().nullable().optional(),
});

export const githubRepoSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  fork: z.boolean(),
  archived: z.boolean().optional(),
  stargazers_count: z.number(),
  language: z.string().nullable(),
  topics: z.array(z.string()).optional(),
  homepage: z.string().nullable().optional(),
  pushed_at: z.string().nullable().optional(),
});

export type GithubUser = z.infer<typeof githubUserSchema>;
export type GithubRepo = z.infer<typeof githubRepoSchema>;

const MAX_REPOS = 8;

function repoLine(r: GithubRepo): string {
  const desc = (r.description ?? "").trim().replace(/\.$/, "");
  const tech = [r.language, ...(r.topics ?? []).map((t) => normaliseSkill(t)).filter((k) => k && k !== normaliseSkill(r.language ?? "")).map(skillLabel)]
    .filter(Boolean)
    .slice(0, 4)
    .join(", ");
  const stars = r.stargazers_count >= 3 ? ` · ${r.stargazers_count} stars on GitHub` : "";
  const live = r.homepage && /^https?:\/\//.test(r.homepage) ? ` · live at ${r.homepage.replace(/^https?:\/\//, "").replace(/\/$/, "")}` : "";
  return `${r.name}${tech ? ` (${tech})` : ""}: ${desc}${stars}${live}`;
}

/** Maps the GitHub API's user and repo lists to resume items. Every line is built from fields GitHub returned. */
export function githubItems(user: GithubUser, repos: GithubRepo[]): ProfileItem[] {
  const own = repos.filter((r) => !r.fork && !r.archived).sort((a, b) => b.stargazers_count - a.stargazers_count || (b.pushed_at ?? "").localeCompare(a.pushed_at ?? ""));
  const items: ProfileItem[] = own.slice(0, MAX_REPOS).map((r, i) => {
    const hasDesc = Boolean(r.description?.trim());
    return {
      id: `gh:repo:${r.name}`,
      section: "PROJECTS",
      title: r.name,
      detail: [r.language, r.stargazers_count ? `${r.stargazers_count} stars` : null, r.description ? null : "no description"].filter(Boolean).join(" · "),
      line: hasDesc ? repoLine(r) : r.name,
      skills: [r.language, ...(r.topics ?? [])].filter((x): x is string => Boolean(x)).map(normaliseSkill),
      include: hasDesc && i < 4,
      reason: hasDesc ? (i >= 4 ? "Only your top 4 projects are ticked so the resume stays one page" : undefined) : "No description on GitHub, so there's nothing to say about it. Add one and re-import.",
      weight: r.stargazers_count,
    };
  });

  const forks = repos.filter((r) => r.fork).slice(0, 2);
  for (const f of forks)
    items.push({ id: `gh:fork:${f.name}`, section: "PROJECTS", title: f.name, detail: "fork", line: f.name, skills: [], include: false, reason: "Forks are ignored: they're someone else's work", weight: 0 });

  const langCounts = new Map<string, number>();
  for (const r of own) if (r.language) langCounts.set(r.language, (langCounts.get(r.language) ?? 0) + 1);
  const langs = [...langCounts.entries()].sort((a, b) => b[1] - a[1]).map(([l]) => l).slice(0, 6);
  if (langs.length)
    items.push({
      id: "gh:languages",
      section: "SKILLS",
      title: "Languages used in your repos",
      detail: langs.join(", "),
      line: `Languages: ${langs.join(", ")}`,
      skills: langs.map(normaliseSkill),
      include: true,
      weight: 0,
    });

  items.push({
    id: "gh:profile",
    section: "SUMMARY",
    title: "GitHub profile link",
    detail: user.html_url.replace(/^https?:\/\//, ""),
    line: `GitHub: ${user.html_url.replace(/^https?:\/\//, "")} · ${user.public_repos} public repositories`,
    skills: [],
    include: false,
    reason: "Your GitHub link goes in the contact line instead",
    weight: 0,
  });
  return items;
}
