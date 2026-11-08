/**
 * The fit score: four weighted parts that add to 100. Everything here is pure so the report page
 * can re-run the exact same maths in the browser when a student marks a skill as "I have used this".
 */

export const WEIGHTS = { skills: 40, keywords: 25, experience: 25, sections: 10 } as const;
export type PartKey = keyof typeof WEIGHTS;

/** A nice-to-have counts half as much as a must-have. */
export const NICE_WEIGHT = 0.5;

/**
 * Embedding similarity (gemini-embedding-001, 768 dims, SEMANTIC_SIMILARITY) is mapped onto 0..1.
 * Measured on real resume lines: unrelated pairs sit around 0.74-0.78 and clear matches above 0.86
 * ("Write SQL queries on PostgreSQL" vs "writing PostgreSQL queries" = 0.89). So LOW maps to 0,
 * HIGH maps to 1. A skill counts "by meaning" only at SKILL_MATCH or above and with a related term.
 */
export const SIMILARITY = { low: 0.77, high: 0.89, skillMatch: 0.82 } as const;

export const STANDARD_SECTIONS = ["Contact", "Education", "Experience", "Projects", "Skills"] as const;

export interface ScoreInputs {
  mustMatched: number;
  mustTotal: number;
  niceMatched: number;
  niceTotal: number;
  keywordsHit: number;
  keywordsTotal: number;
  /** Best similarity for each JD responsibility, already 0..1 raw cosine (or word overlap). */
  responsibilitySims: number[];
  sectionsFound: number;
}

export interface ScorePart {
  key: PartKey;
  name: string;
  weight: number;
  /** 0..1 */
  pct: number;
  points: number;
  formula: string;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number, digits = 1) => n.toFixed(digits);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function relevanceOf(similarity: number): number {
  return clamp01((similarity - SIMILARITY.low) / (SIMILARITY.high - SIMILARITY.low));
}

function skillsPart(i: ScoreInputs): ScorePart {
  const denom = i.mustTotal + NICE_WEIGHT * i.niceTotal;
  const pct = denom === 0 ? 1 : (i.mustMatched + NICE_WEIGHT * i.niceMatched) / denom;
  const formula =
    denom === 0
      ? "The JD names no specific skills, so this part is full marks."
      : `(${i.mustMatched} must + 0.5 × ${i.niceMatched} nice) ÷ (${i.mustTotal} + 0.5 × ${i.niceTotal}) = ${fmt(pct * 100)}% × ${WEIGHTS.skills}`;
  return { key: "skills", name: "Skills coverage", weight: WEIGHTS.skills, pct, points: round1(pct * WEIGHTS.skills), formula };
}

function keywordsPart(i: ScoreInputs): ScorePart {
  const pct = i.keywordsTotal === 0 ? 1 : i.keywordsHit / i.keywordsTotal;
  const formula =
    i.keywordsTotal === 0
      ? "No scannable keywords found in the JD, so this part is full marks."
      : `${i.keywordsHit} of ${i.keywordsTotal} JD keywords appear word-for-word in your resume = ${fmt(pct * 100)}% × ${WEIGHTS.keywords}`;
  return { key: "keywords", name: "Keyword overlap", weight: WEIGHTS.keywords, pct, points: round1(pct * WEIGHTS.keywords), formula };
}

function experiencePart(i: ScoreInputs): ScorePart {
  const sims = i.responsibilitySims;
  if (sims.length === 0) {
    const fallback = skillsPart(i).pct;
    return {
      key: "experience",
      name: "Experience relevance",
      weight: WEIGHTS.experience,
      pct: fallback,
      points: round1(fallback * WEIGHTS.experience),
      formula: `The JD lists no responsibilities, so this part reuses skills coverage (${fmt(fallback * 100)}%) × ${WEIGHTS.experience}`,
    };
  }
  const rel = sims.map(relevanceOf);
  const pct = rel.reduce((a, b) => a + b, 0) / rel.length;
  const formula = `average relevance of your closest line to each of ${sims.length} responsibilities (similarity ${SIMILARITY.low} → 0, ${SIMILARITY.high} → 1) = ${fmt(pct * 100)}% × ${WEIGHTS.experience}`;
  return { key: "experience", name: "Experience relevance", weight: WEIGHTS.experience, pct, points: round1(pct * WEIGHTS.experience), formula };
}

function sectionsPart(i: ScoreInputs): ScorePart {
  const total = STANDARD_SECTIONS.length;
  const pct = i.sectionsFound / total;
  return {
    key: "sections",
    name: "Section completeness",
    weight: WEIGHTS.sections,
    pct,
    points: round1(pct * WEIGHTS.sections),
    formula: `${i.sectionsFound} of ${total} standard sections found (${STANDARD_SECTIONS.join(", ")}) × ${WEIGHTS.sections}`,
  };
}

export function scoreParts(inputs: ScoreInputs): ScorePart[] {
  return [skillsPart(inputs), keywordsPart(inputs), experiencePart(inputs), sectionsPart(inputs)];
}

/** Rounded from the unrounded parts, so the total never drifts from the formula by more than 0.5. */
export function totalScore(parts: readonly ScorePart[]): number {
  return Math.round(parts.reduce((sum, p) => sum + p.pct * p.weight, 0));
}

export function verdict(score: number, missingMust: number): string {
  const fit = score >= 75 ? "Strong fit" : score >= 55 ? "Decent fit" : score >= 35 ? "A stretch" : "Weak fit";
  if (missingMust === 0) return `${fit}, no must-haves missing`;
  return `${fit}, ${missingMust} must-have${missingMust === 1 ? "" : "s"} missing`;
}
