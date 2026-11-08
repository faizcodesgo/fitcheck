import { describe, expect, it } from "vitest";
import { normaliseJob } from "@/lib/jd/normalise";
import { DEMO_JD_BACKEND, DEMO_RESUME_TEXT } from "@/lib/fixtures/demo-resume";
import { parseResumeSections } from "@/lib/resume/sections";
import { buildReport, projectedInputs, wordOverlapBest, type SemanticInput } from "./report";
import { relevanceOf, scoreParts, SIMILARITY, totalScore, verdict, WEIGHTS, type ScoreInputs } from "./score";

const base: ScoreInputs = {
  mustMatched: 7,
  mustTotal: 10,
  niceMatched: 2,
  niceTotal: 5,
  keywordsHit: 12,
  keywordsTotal: 20,
  responsibilitySims: [SIMILARITY.high, SIMILARITY.low, (SIMILARITY.low + SIMILARITY.high) / 2],
  sectionsFound: 4,
};

describe("scoreParts", () => {
  it("weights add to 100", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("computes each part exactly as its formula says", () => {
    const [skills, keywords, experience, sections] = scoreParts(base);
    // (7 + 0.5 × 2) ÷ (10 + 0.5 × 5) = 8 / 12.5 = 0.64
    expect(skills!.pct).toBeCloseTo(0.64);
    expect(skills!.points).toBe(25.6);
    expect(skills!.formula).toBe("(7 must + 0.5 × 2 nice) ÷ (10 + 0.5 × 5) = 64.0% × 40");
    expect(keywords!.pct).toBeCloseTo(0.6);
    expect(keywords!.points).toBe(15);
    // relevance: high -> 1, low -> 0, midpoint -> 0.5; average 0.5
    expect(experience!.pct).toBeCloseTo(0.5);
    expect(experience!.points).toBe(12.5);
    expect(sections!.points).toBe(8);
  });

  it("total is the rounded sum of the parts", () => {
    const parts = scoreParts(base);
    expect(totalScore(parts)).toBe(Math.round(25.6 + 15 + 12.5 + 8));
  });

  it("is 100 for a perfect resume and 0 for an empty one", () => {
    const perfect: ScoreInputs = { mustMatched: 4, mustTotal: 4, niceMatched: 2, niceTotal: 2, keywordsHit: 9, keywordsTotal: 9, responsibilitySims: [0.9, 0.95], sectionsFound: 5 };
    expect(totalScore(scoreParts(perfect))).toBe(100);
    const empty: ScoreInputs = { mustMatched: 0, mustTotal: 4, niceMatched: 0, niceTotal: 2, keywordsHit: 0, keywordsTotal: 9, responsibilitySims: [0.1], sectionsFound: 0 };
    expect(totalScore(scoreParts(empty))).toBe(0);
  });

  it("gives full marks for parts the JD has nothing to check, and says so", () => {
    const parts = scoreParts({ ...base, mustTotal: 0, mustMatched: 0, niceTotal: 0, niceMatched: 0, keywordsTotal: 0, keywordsHit: 0 });
    expect(parts[0]!.pct).toBe(1);
    expect(parts[0]!.formula).toMatch(/no specific skills/);
    expect(parts[1]!.pct).toBe(1);
  });

  it("falls back to skills coverage when the JD lists no responsibilities", () => {
    const parts = scoreParts({ ...base, responsibilitySims: [] });
    expect(parts[2]!.pct).toBeCloseTo(parts[0]!.pct);
  });

  it("maps similarity onto relevance linearly between the thresholds", () => {
    expect(relevanceOf(SIMILARITY.low)).toBe(0);
    expect(relevanceOf(SIMILARITY.high)).toBe(1);
    expect(relevanceOf(0.2)).toBe(0);
    expect(relevanceOf(0.99)).toBe(1);
  });

  it("verdict names the missing must-haves", () => {
    expect(verdict(80, 0)).toBe("Strong fit, no must-haves missing");
    expect(verdict(60, 1)).toBe("Decent fit, 1 must-have missing");
    expect(verdict(40, 3)).toBe("A stretch, 3 must-haves missing");
  });
});

describe("buildReport", () => {
  const parsed = parseResumeSections(DEMO_RESUME_TEXT);
  const job = normaliseJob(
    {
      company: "Ledgerline",
      role: "Backend Developer Intern",
      mustHave: ["Java or Node.js", "REST APIs", "SQL", "PostgreSQL", "Git", "Data structures and algorithms"],
      niceToHave: ["Docker", "Kubernetes", "Redis", "AWS", "CI/CD"],
      experienceLevel: "internship",
      minYears: null,
      responsibilities: ["Design and build REST APIs for invoicing and payouts", "Write unit tests and take part in code reviews"],
      keywords: ["payments", "code reviews"],
    },
    DEMO_JD_BACKEND,
  );
  const lines = parsed.sections.flatMap((s) => s.lines.map((l) => l.text));
  const semantic: SemanticInput = {
    method: "word-overlap",
    must: job.mustHave.map((r) => wordOverlapBest(r.label, lines)),
    nice: job.niceToHave.map((r) => wordOverlapBest(r.label, lines)),
    responsibilities: job.responsibilities.map((r) => wordOverlapBest(r, lines)),
  };
  const report = buildReport(job, DEMO_RESUME_TEXT, parsed, semantic);

  it("splits 'Java or Node.js' and counts the alias match", () => {
    expect(job.mustHave.map((s) => s.key)).toEqual(["java", "nodejs", "rest", "sql", "postgresql", "git", "dsa"]);
    expect(report.matched.find((m) => m.key === "nodejs")?.via).toBe("listed");
  });

  it("lists missing must-haves and nice-to-haves separately", () => {
    expect(report.missingMust.map((s) => s.key)).toEqual(expect.arrayContaining(["java"]));
    expect(report.missingNice.map((s) => s.key)).toEqual(expect.arrayContaining(["kubernetes", "aws", "ci-cd"]));
    expect(report.missingNice.map((s) => s.key)).not.toContain("docker");
  });

  it("score equals the total of its own parts", () => {
    expect(report.score).toBe(totalScore(report.parts));
    expect(report.inputs.mustTotal).toBe(7);
  });

  it("projects the score up when a missing skill is marked 'I have used this', without changing the real score", () => {
    const projected = totalScore(scoreParts(projectedInputs(report, ["kubernetes"])));
    expect(projected).toBeGreaterThan(report.score);
    expect(report.trays.have).toEqual([]);
  });
});

describe("two-key 'by meaning' rule", () => {
  const parsed = parseResumeSections(DEMO_RESUME_TEXT);
  const job = normaliseJob(
    { company: null, role: null, mustHave: ["REST APIs", "Kubernetes"], niceToHave: [], experienceLevel: "internship", minYears: null, responsibilities: [], keywords: [] },
    "REST APIs Kubernetes",
  );
  const endpoints = "Worked on building backend endpoints in Node.js and Express";
  const docker = "Helped with deploying the service using Docker on a shared Linux server.";
  const resumeText = [endpoints, docker].join("\n");

  it("credits REST from 'built backend endpoints' but not Kubernetes from a Docker line, at the same similarity", () => {
    const report = buildReport(job, resumeText, parsed, {
      method: "embeddings",
      must: [{ text: endpoints, similarity: 0.86 }, { text: docker, similarity: 0.86 }],
      nice: [],
      responsibilities: [],
    });
    expect(report.matched).toEqual([expect.objectContaining({ key: "rest", via: "meaning", term: "endpoints" })]);
    expect(report.missingMust.map((s) => s.key)).toEqual(["kubernetes"]);
    expect(report.semantic.find((p) => p.requirement === "Kubernetes")).toMatchObject({ matched: false, note: expect.stringMatching(/not counted/) });
  });

  it("does not credit a related term when the line isn't semantically close", () => {
    const report = buildReport(job, resumeText, parsed, { method: "embeddings", must: [{ text: endpoints, similarity: 0.7 }, null], nice: [], responsibilities: [] });
    expect(report.matched).toEqual([]);
  });
});

describe("wordOverlapBest", () => {
  it("picks the line sharing the most content words", () => {
    const best = wordOverlapBest("Write SQL queries on PostgreSQL", ["Made a Discord bot", "Wrote PostgreSQL queries for the dashboard"]);
    expect(best?.text).toBe("Wrote PostgreSQL queries for the dashboard");
    expect(best!.similarity).toBeGreaterThan(SIMILARITY.low);
  });

  it("returns null when there is nothing to compare", () => {
    expect(wordOverlapBest("the and of", ["x"])).toBeNull();
    expect(wordOverlapBest("SQL", [])).toBeNull();
  });
});
