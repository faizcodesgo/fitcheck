import type { ExtractedJob, SkillRef } from "@/lib/jd/schema";
import { scanTerms } from "@/lib/jd/normalise";
import { sectionOf } from "@/lib/resume/sections";
import type { ParsedResume } from "@/lib/resume/types";
import { findSkills, resumeHasSkill, textMentions } from "@/lib/skills/normalise";
import { relatedTermIn } from "@/lib/skills/related";
import { scoreParts, SIMILARITY, totalScore, verdict, type ScoreInputs, type ScorePart } from "./score";

export interface BestLine {
  text: string;
  similarity: number;
}

export interface SemanticInput {
  method: "embeddings" | "word-overlap";
  must: (BestLine | null)[];
  nice: (BestLine | null)[];
  responsibilities: (BestLine | null)[];
}

export interface SkillResult extends SkillRef {
  /** "listed": the resume names it (any alias). "meaning": a resume line says the same thing in other words. */
  via: "listed" | "meaning";
  evidence?: string;
  similarity?: number;
  /** The related word in the evidence line that confirmed the match, e.g. "endpoints" for REST. */
  term?: string;
}

export interface SemanticPair {
  requirement: string;
  kind: "must" | "nice" | "responsibility";
  evidence: string;
  similarity: number;
  matched: boolean;
  /** Why a close-looking skill pair still wasn't counted. */
  note?: string;
}

export interface MatchReport {
  version: 1;
  score: number;
  verdict: string;
  parts: ScorePart[];
  inputs: ScoreInputs;
  matched: SkillResult[];
  missingMust: SkillRef[];
  missingNice: SkillRef[];
  keywords: { hit: string[]; missed: string[] };
  semantic: SemanticPair[];
  method: SemanticInput["method"];
  level: { jd: ExtractedJob["experienceLevel"]; minYears: number | null; note: string | null };
  sectionsFound: string[];
  /** Skills the student marked on the report. Never changes the stored score, only the projection. */
  trays: { have: string[]; learn: string[] };
}

function sectionsPresent(parsed: ParsedResume): string[] {
  const c = parsed.contact;
  const found: string[] = [];
  if (c.email || c.phone) found.push("Contact");
  if (sectionOf(parsed, "EDUCATION")) found.push("Education");
  if (sectionOf(parsed, "EXPERIENCE")) found.push("Experience");
  if (sectionOf(parsed, "PROJECTS")) found.push("Projects");
  if (sectionOf(parsed, "SKILLS")) found.push("Skills");
  return found;
}

function levelNote(job: ExtractedJob, parsed: ParsedResume): string | null {
  if (job.minYears && job.minYears >= 2)
    return `The JD asks for ${job.minYears}+ years. Internships rarely count in full, so apply only if you can show equivalent work.`;
  if ((job.experienceLevel === "mid" || job.experienceLevel === "senior") && !sectionOf(parsed, "EXPERIENCE"))
    return "This reads as an experienced-hire role and your resume has no Experience section.";
  return null;
}

function classifySkills(refs: readonly SkillRef[], best: readonly (BestLine | null)[], skills: Set<string>, text: string) {
  const matched: SkillResult[] = [];
  const missing: SkillRef[] = [];
  refs.forEach((ref, i) => {
    if (resumeHasSkill(skills, text, ref.key)) {
      matched.push({ ...ref, via: "listed" });
      return;
    }
    const b = best[i];
    const term = b && b.similarity >= SIMILARITY.skillMatch ? relatedTermIn(ref.key, b.text) : null;
    if (b && term) matched.push({ ...ref, via: "meaning", evidence: b.text, similarity: b.similarity, term });
    else missing.push(ref);
  });
  return { matched, missing };
}

function semanticPairs(job: ExtractedJob, sem: SemanticInput, listed: Set<string>): SemanticPair[] {
  const pairs: SemanticPair[] = [];
  const add = (refs: readonly SkillRef[], best: readonly (BestLine | null)[], kind: "must" | "nice") =>
    refs.forEach((r, i) => {
      const b = best[i];
      // A skill the resume names outright needs no "by meaning" explanation.
      if (!b || listed.has(r.key)) return;
      const close = b.similarity >= SIMILARITY.skillMatch;
      const term = close ? relatedTermIn(r.key, b.text) : null;
      pairs.push({
        requirement: r.label,
        kind,
        evidence: b.text,
        similarity: b.similarity,
        matched: Boolean(term),
        note: term ? `confirmed by "${term}"` : close ? "close in meaning, but no related term in the line, so not counted" : undefined,
      });
    });
  add(job.mustHave, sem.must, "must");
  add(job.niceToHave, sem.nice, "nice");
  job.responsibilities.forEach((r, i) => {
    const b = sem.responsibilities[i];
    if (b) pairs.push({ requirement: r, kind: "responsibility", evidence: b.text, similarity: b.similarity, matched: b.similarity >= SIMILARITY.skillMatch });
  });
  return pairs.sort((a, b) => b.similarity - a.similarity);
}

/** Builds the full, explainable match report. Pure: same inputs, same report. */
export function buildReport(job: ExtractedJob, resumeText: string, parsed: ParsedResume, sem: SemanticInput): MatchReport {
  const skills = findSkills(resumeText);
  const must = classifySkills(job.mustHave, sem.must, skills, resumeText);
  const nice = classifySkills(job.niceToHave, sem.nice, skills, resumeText);
  const terms = scanTerms(job);
  const hit = terms.filter((t) => textMentions(resumeText, t));
  const sectionsFound = sectionsPresent(parsed);

  const inputs: ScoreInputs = {
    mustMatched: must.matched.length,
    mustTotal: job.mustHave.length,
    niceMatched: nice.matched.length,
    niceTotal: job.niceToHave.length,
    keywordsHit: hit.length,
    keywordsTotal: terms.length,
    responsibilitySims: job.responsibilities.map((_, i) => sem.responsibilities[i]?.similarity ?? 0),
    sectionsFound: sectionsFound.length,
  };
  const parts = scoreParts(inputs);
  const score = totalScore(parts);
  const listed = new Set([...must.matched, ...nice.matched].filter((m) => m.via === "listed").map((m) => m.key));

  return {
    version: 1,
    score,
    verdict: verdict(score, must.missing.length),
    parts,
    inputs,
    matched: [...must.matched, ...nice.matched],
    missingMust: must.missing,
    missingNice: nice.missing,
    keywords: { hit, missed: terms.filter((t) => !hit.includes(t)) },
    semantic: semanticPairs(job, sem, listed),
    method: sem.method,
    level: { jd: job.experienceLevel, minYears: job.minYears, note: levelNote(job, parsed) },
    sectionsFound,
    trays: { have: [], learn: [] },
  };
}

/**
 * The score if the student added the skills they marked "I have used this" to their resume.
 * Shown next to the real score, never instead of it.
 */
export function projectedInputs(report: Pick<MatchReport, "inputs" | "missingMust" | "missingNice">, have: readonly string[]): ScoreInputs {
  const set = new Set(have);
  const addMust = report.missingMust.filter((s) => set.has(s.key)).length;
  const addNice = report.missingNice.filter((s) => set.has(s.key)).length;
  return { ...report.inputs, mustMatched: report.inputs.mustMatched + addMust, niceMatched: report.inputs.niceMatched + addNice };
}

const STOP = new Set(
  "a an and are as at be by for from has have in into is it its of on or our the their this to was we were will with you your using use used build built work worked develop developed".split(
    " ",
  ),
);

function contentWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}+#]+/u)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => w.replace(/(ing|ed|es|s)$/, "")),
  );
}

/**
 * Fallback similarity when embeddings are unavailable: Dice overlap of content words, placed on the
 * embedding scale (no overlap = LOW, half the words shared = HIGH) so the same thresholds apply.
 * Only catches shared words, never paraphrases.
 */
export function wordOverlapBest(requirement: string, lines: readonly string[]): BestLine | null {
  const req = contentWords(requirement);
  if (req.size === 0 || lines.length === 0) return null;
  let best: BestLine | null = null;
  for (const line of lines) {
    const words = contentWords(line);
    let shared = 0;
    for (const w of req) if (words.has(w)) shared++;
    const dice = (2 * shared) / (req.size + words.size || 1);
    const similarity = Math.round(Math.min(1, SIMILARITY.low + dice * 2 * (SIMILARITY.high - SIMILARITY.low)) * 1000) / 1000;
    if (!best || similarity > best.similarity) best = { text: line, similarity };
  }
  return best;
}
