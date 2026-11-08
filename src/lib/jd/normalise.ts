import { skillLabel, SKILL_BY_KEY } from "@/lib/skills/dictionary";
import { normaliseSkill, tidy } from "@/lib/skills/normalise";
import type { AiJob, ExtractedJob, SkillRef } from "./schema";

/** Phrases that are requirements but not skills; they'd only add noise to coverage. */
const NOT_A_SKILL = /^(bachelor|b\.?tech|b\.?e\b|degree|graduat|good|strong|excellent|ability|willing|eager|passion|knowledge of|understanding of|familiarity|experience|\d+\+? years?)/i;

function toRefs(raw: readonly string[]): SkillRef[] {
  const out: SkillRef[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const trimmed = r.trim();
    if (!trimmed) continue;
    // "React/Next.js" or "AWS or GCP" lists two skills in one item; "CI/CD" is one known skill.
    const whole = SKILL_BY_KEY.has(normaliseSkill(trimmed));
    const parts = whole || trimmed.length >= 60 ? [trimmed] : trimmed.split(/\s*(?:\/|,|\bor\b|\band\b|&)\s*/i);
    for (const part of parts) {
      const p = part.trim();
      if (!p || p.length > 60) continue;
      const key = normaliseSkill(p);
      if (!key || seen.has(key)) continue;
      if (!SKILL_BY_KEY.has(key) && NOT_A_SKILL.test(p)) continue;
      seen.add(key);
      out.push({ key, label: SKILL_BY_KEY.has(key) ? skillLabel(key) : p, said: p });
    }
  }
  return out;
}

function dedupeText(items: readonly string[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const i of items) {
    const t = i.trim().replace(/\s+/g, " ");
    const k = tidy(t);
    if (t && !seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
    if (out.length === max) break;
  }
  return out;
}

/**
 * Turns the model's raw lists into canonical skills. A skill listed as both must-have and
 * nice-to-have counts once, as a must-have. Skills the JD text mentions but the model missed are
 * not added: what the model labelled is what we score, and the rules extractor covers outages.
 */
export function normaliseJob(ai: AiJob, jdText: string): ExtractedJob {
  const mustHave = toRefs(ai.mustHave);
  const mustKeys = new Set(mustHave.map((s) => s.key));
  const niceToHave = toRefs(ai.niceToHave).filter((s) => !mustKeys.has(s.key));
  const skillWords = new Set([...mustHave, ...niceToHave].map((s) => tidy(s.label)));
  const keywords = dedupeText(
    ai.keywords.filter((k) => !skillWords.has(tidy(k)) && k.length <= 40),
    25,
  );
  // Keywords must be literally in the JD, otherwise they aren't something an ATS would scan for.
  const lowerJd = jdText.toLowerCase();
  return {
    company: ai.company?.trim() || null,
    role: ai.role?.trim() || null,
    mustHave,
    niceToHave,
    experienceLevel: ai.experienceLevel,
    minYears: ai.minYears,
    responsibilities: dedupeText(ai.responsibilities, 10),
    keywords: keywords.filter((k) => lowerJd.includes(k.toLowerCase())),
  };
}

/** Every keyword the score's keyword-overlap part checks: skills first, then other ATS terms. */
export function scanTerms(job: ExtractedJob): string[] {
  // A long phrase like "Experience with React" would never appear verbatim; scan for the skill instead.
  const term = (s: SkillRef) => (s.said.split(/\s+/).length <= 3 ? s.said : s.label);
  return dedupeText([...job.mustHave.map(term), ...job.niceToHave.map(term), ...job.keywords], 40);
}
