import { findSkills } from "@/lib/skills/normalise";
import type { ProfileItem } from "./types";

const GENERIC = /^(home|about|about me|contact|contact me|blog|resume|cv|skills|experience|education|projects|my work|work|portfolio|hello|hi|menu|get in touch|services|testimonials|footer|navigation)\b/i;

function decode(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function headings(html: string): string[] {
  return [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)].map((m) => decode(m[1] ?? "")).filter((h) => h.length >= 3 && h.length <= 70 && !GENERIC.test(h));
}

/**
 * Reads a portfolio page's own headings as candidate projects. They start unticked: a heading could
 * be anything, so the student confirms which ones are real projects.
 */
export function portfolioItems(url: URL, html: string): ProfileItem[] {
  const host = url.host.replace(/^www\./, "");
  const pageTitle = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const items: ProfileItem[] = [
    {
      id: "pf:site",
      section: "SUMMARY",
      title: "Portfolio link",
      detail: host + (pageTitle ? ` · "${pageTitle.slice(0, 60)}"` : ""),
      line: `Portfolio: ${host}${url.pathname !== "/" ? url.pathname : ""}`,
      skills: [],
      include: true,
      weight: 0,
    },
  ];
  const seen = new Set<string>();
  for (const h of headings(html)) {
    const key = h.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `pf:h:${key.slice(0, 40)}`,
      section: "PROJECTS",
      title: h,
      detail: `heading on ${host}`,
      line: `${h} (write-up at ${host})`,
      skills: [...findSkills(h)],
      include: false,
      reason: "Tick it if this heading is a real project",
      weight: 0,
    });
    if (items.length >= 7) break;
  }
  return items;
}
