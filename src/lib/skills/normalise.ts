import { SKILLS, SKILL_BY_KEY, type SkillDef } from "./dictionary";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Word boundaries that also work around symbols, so "C++", "C#" and "Node.js" match as whole tokens. */
function boundaryPattern(alias: string, flags: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}+#.])${escape(alias)}(?![\\p{L}\\p{N}+#]|\\.[\\p{L}\\p{N}])`, flags);
}

interface CompiledSkill {
  def: SkillDef;
  patterns: RegExp[];
}

const COMPILED: CompiledSkill[] = SKILLS.map((def) => ({
  def,
  patterns: [
    ...def.aliases.map((a) => boundaryPattern(a, "iu")),
    ...(def.exact ?? []).map((a) => boundaryPattern(a, "u")),
  ],
}));

const ALIAS_INDEX: ReadonlyMap<string, string> = new Map(
  SKILLS.flatMap((def) => [...def.aliases, ...(def.exact ?? []).map((e) => e.toLowerCase()), def.key].map((a) => [a, def.key] as const)),
);

/** Lowercase, trimmed, punctuation-light form used to compare free-text skills. */
export function tidy(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–•*·,;:]+|[\s\-–•*·,;:.]+$/g, "")
    .trim();
}

/**
 * Maps any spelling to a canonical skill key: "JS", "javascript" and "ES6" all become "javascript".
 * Unknown skills keep a tidy slug so two JDs that both say "Snowflake" still line up.
 */
export function normaliseSkill(raw: string): string {
  const t = tidy(raw);
  if (!t) return "";
  const direct = ALIAS_INDEX.get(t);
  if (direct) return direct;
  const noVersion = t.replace(/\s*v?\d+(\.\d+)*$/, "");
  const versioned = ALIAS_INDEX.get(noVersion);
  if (versioned) return versioned;
  // A JD often writes "Experience with React" or "Strong SQL": take the single known skill inside.
  const found = findSkills(raw);
  if (found.size === 1) return [...found][0]!;
  return t.replace(/[^\p{L}\p{N}+#. ]/gu, "").replace(/ /g, "-");
}

/** Canonical keys, deduplicated, empty strings dropped, order kept. */
export function normaliseSkills(raw: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const key = normaliseSkill(r);
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

/** URLs and emails are removed first so "github.com/ananya" doesn't count as knowing Git. */
function stripLinks(text: string): string {
  return text.replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ").replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, " ").replace(/\b[\w-]+\.(?:com|io|dev|in|me|app)\/\S*/gi, " ");
}

/** Every dictionary skill mentioned anywhere in the text. */
export function findSkills(text: string): Set<string> {
  const clean = stripLinks(text);
  const found = new Set<string>();
  for (const { def, patterns } of COMPILED) {
    if (patterns.some((p) => p.test(clean))) found.add(def.key);
  }
  return found;
}

export function isKnownSkill(key: string): boolean {
  return SKILL_BY_KEY.has(key);
}

/** A free-text skill (not in the dictionary) counts as present if its words appear in the text. */
export function textMentions(text: string, skill: string): boolean {
  const t = tidy(skill.replace(/-/g, " "));
  if (!t) return false;
  return boundaryPattern(t, "iu").test(stripLinks(text));
}

/** True if the resume mentions the skill, whether it's a dictionary key or a free-text one. */
export function resumeHasSkill(resumeSkills: ReadonlySet<string>, resumeText: string, key: string): boolean {
  if (resumeSkills.has(key)) return true;
  return !isKnownSkill(key) && textMentions(resumeText, key);
}
