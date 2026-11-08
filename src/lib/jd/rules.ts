import { skillLabel } from "@/lib/skills/dictionary";
import { findSkills } from "@/lib/skills/normalise";
import type { AiJob, ExperienceLevel } from "./schema";

type Block = "must" | "nice" | "resp" | "other";

const BLOCK_HEADINGS: [Block, RegExp][] = [
  ["other", /^(about (the |us|our )?(role|company|team|us)?|who we are|benefits|perks|why join)/i],
  ["nice", /(nice[\s-]to[\s-]have|good[\s-]to[\s-]have|bonus|preferred|plus points?|added advantage|desirable|it'?s a plus)/i],
  ["must", /(requirements?|must[\s-]haves?|qualifications?|what you('ll)? need|what we('re)? looking for|who you are|skills required|you have|eligibility)/i],
  ["resp", /(responsibilit|what you('ll)? do|the role|your role|day[\s-]to[\s-]day|you will|key result|job description)/i],
];

function blockOf(line: string): Block | null {
  const t = line.trim();
  if (t.length > 70) return null;
  for (const [block, re] of BLOCK_HEADINGS) if (re.test(t)) return block;
  return null;
}

export function detectLevel(text: string): { level: ExperienceLevel; minYears: number | null } {
  const years = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?years?/gi)].map((m) => Number(m[1])).filter((n) => n <= 30);
  const minYears = years.length ? Math.min(...years) : null;
  if (/\bintern(ship)?\b/i.test(text)) return { level: "internship", minYears };
  if (/\b(fresher|new grad|graduate (engineer|trainee)|campus|entry[\s-]level|0\s*-\s*1 years?)\b/i.test(text)) return { level: "fresher", minYears };
  if (minYears === null) return { level: "fresher", minYears };
  if (minYears <= 2) return { level: "junior", minYears };
  if (minYears <= 5) return { level: "mid", minYears };
  return { level: "senior", minYears };
}

const stripBullet = (l: string) => l.replace(/^\s*(?:[•●▪◦\-–—*]|\d{1,2}[.)])\s*/u, "").trim();

/**
 * Offline extractor used when Gemini is unavailable. It reads headings like "Requirements" and
 * "Nice to have" and finds dictionary skills under each. Less thorough than the model, never made up.
 */
export function extractJobByRules(text: string): AiJob {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const blocks: Record<Block, string[]> = { must: [], nice: [], resp: [], other: [] };
  let current: Block = "other";
  for (const line of lines) {
    const b = blockOf(line);
    if (b) {
      current = b;
      const rest = line.split(/[:–-]\s*/).slice(1).join(" ").trim();
      if (rest.length > 10) blocks[current].push(rest);
      continue;
    }
    // Inline cues inside a requirements list ("React is a plus") move that line to nice-to-have.
    const inlineNice = current === "must" && /(is a plus|nice to have|preferred|bonus|good to have)/i.test(line);
    blocks[inlineNice ? "nice" : current].push(line);
  }

  const niceSkills = findSkills(blocks.nice.join("\n"));
  let mustSkills = findSkills([...blocks.must, ...blocks.resp].join("\n"));
  // No headings at all: every skill in the JD is treated as required.
  if (blocks.must.length === 0 && blocks.resp.length === 0) mustSkills = findSkills(text);
  for (const k of mustSkills) niceSkills.delete(k);

  const responsibilities = (blocks.resp.length ? blocks.resp : blocks.other)
    .map(stripBullet)
    .filter((l) => l.split(/\s+/).length >= 4 && l.length <= 300)
    .slice(0, 10);

  const { level, minYears } = detectLevel(text);
  const firstLine = lines[0] ?? "";
  return {
    company: null,
    role: firstLine.length <= 100 ? firstLine : null,
    mustHave: [...mustSkills].map(skillLabel),
    niceToHave: [...niceSkills].map(skillLabel),
    experienceLevel: level,
    minYears,
    responsibilities,
    keywords: [],
  };
}
