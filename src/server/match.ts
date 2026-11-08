import type { Prisma } from "@/generated/prisma/client";
import type { ExtractedJob } from "@/lib/jd/schema";
import { buildReport, wordOverlapBest, type BestLine, type MatchReport, type SemanticInput } from "@/lib/match/report";
import { resumeChunks } from "@/lib/resume/chunks";
import type { ParsedResume } from "@/lib/resume/types";
import { skillQueryText } from "@/lib/skills/related";
import { findOwned } from "./access";
import { db } from "./db";
import { ensureEmbeddings, missingEmbeddings, nearestLines } from "./embeddings";
import { HttpError } from "./errors";
import { track } from "./usage";

const WORK_SECTIONS = new Set(["EXPERIENCE", "PROJECTS", "ACHIEVEMENTS", "SUMMARY", "OTHER"]);

async function semanticFor(jobId: string, resumeId: string, job: ExtractedJob, parsed: ParsedResume): Promise<SemanticInput> {
  const [chunksMissing, reqsMissing] = await Promise.all([missingEmbeddings("ResumeChunk", { resumeId }), missingEmbeddings("JobRequirement", { jobId })]);
  const ok = (await ensureEmbeddings("ResumeChunk", chunksMissing)) && (await ensureEmbeddings("JobRequirement", reqsMissing));

  if (ok) {
    const rows = await nearestLines(jobId, resumeId);
    const pick = (kind: "MUST" | "NICE" | "RESPONSIBILITY", n: number): (BestLine | null)[] =>
      Array.from({ length: n }, (_, i) => {
        const r = rows.find((x) => x.kind === kind && x.position === i);
        return r ? { text: r.text, similarity: r.similarity } : null;
      });
    return {
      method: "embeddings",
      must: pick("MUST", job.mustHave.length),
      nice: pick("NICE", job.niceToHave.length),
      responsibilities: pick("RESPONSIBILITY", job.responsibilities.length),
    };
  }

  const chunks = resumeChunks(parsed);
  const lines = chunks.map((c) => c.text);
  // Same rule as the SQL path: responsibilities are evidenced by work lines, not skill lists.
  const workLines = chunks.filter((c) => WORK_SECTIONS.has(c.section)).map((c) => c.text);
  return {
    method: "word-overlap",
    must: job.mustHave.map((s) => wordOverlapBest(skillQueryText(s.label, s.key), lines)),
    nice: job.niceToHave.map((s) => wordOverlapBest(skillQueryText(s.label, s.key), lines)),
    responsibilities: job.responsibilities.map((r) => wordOverlapBest(r, workLines)),
  };
}

/** Scores one resume against one job and stores the report. Re-running replaces the old report but keeps the student's trays. */
export async function runMatch(userId: string, resumeId: string, jobId: string): Promise<{ id: string; report: MatchReport }> {
  const [resume, job] = await Promise.all([findOwned(db.resume, userId, resumeId, "resume"), findOwned(db.job, userId, jobId, "job")]);
  const parsed = resume.parsed as unknown as ParsedResume;
  const extracted = job.extracted as unknown as ExtractedJob;
  const semantic = await semanticFor(job.id, resume.id, extracted, parsed);
  const report = buildReport(extracted, resume.rawText, parsed, semantic);

  const existing = await db.match.findUnique({ where: { resumeId_jobId: { resumeId, jobId } }, select: { report: true } });
  if (existing) report.trays = (existing.report as unknown as MatchReport).trays ?? report.trays;

  const json = report as unknown as Prisma.InputJsonValue;
  const saved = await db.match.upsert({
    where: { resumeId_jobId: { resumeId, jobId } },
    create: { userId, resumeId, jobId, score: report.score, report: json },
    update: { score: report.score, report: json },
    select: { id: true },
  });
  // The first resume matched against a job becomes the one the tracker shows.
  if (!job.resumeId) await db.job.updateMany({ where: { id: jobId, userId }, data: { resumeId } });
  await track("MATCH_RUN", userId);
  return { id: saved.id, report };
}

export async function getMatch(userId: string, id: string) {
  const match = await db.match.findFirst({
    where: { id, userId },
    include: {
      resume: { select: { id: true, label: true, ats: true, fileKind: true } },
      job: { select: { id: true, company: true, role: true, status: true, sourceUrl: true, extractor: true, extracted: true } },
    },
  });
  if (!match) throw new HttpError(404, "That report doesn't exist or isn't yours.");
  return match;
}

export async function saveTrays(userId: string, id: string, trays: { have: string[]; learn: string[] }) {
  const match = await getMatch(userId, id);
  const report = match.report as unknown as MatchReport;
  const missing = new Set([...report.missingMust, ...report.missingNice].map((s) => s.key));
  // Only skills this report actually lists as missing can go in a tray.
  const clean = { have: trays.have.filter((k) => missing.has(k)), learn: trays.learn.filter((k) => missing.has(k) && !trays.have.includes(k)) };
  await db.match.update({ where: { id: match.id }, data: { report: { ...report, trays: clean } as unknown as Prisma.InputJsonValue } });
  return clean;
}

export function recentMatches(userId: string, take = 8) {
  return db.match.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take,
    select: {
      id: true,
      score: true,
      updatedAt: true,
      report: true,
      resume: { select: { label: true } },
      job: { select: { id: true, company: true, role: true, status: true } },
    },
  });
}
