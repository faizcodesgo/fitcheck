import type { MatchReport } from "@/lib/match/report";
import { db } from "./db";
import { HttpError } from "./errors";
import { runMatch } from "./match";
import { track } from "./usage";

export interface CompareRow {
  id: string;
  name: string;
  sub: string;
  score: number;
  matchId: string;
  missingMust: string[];
}

async function scoreFor(userId: string, resumeId: string, jobId: string): Promise<{ id: string; report: MatchReport }> {
  const existing = await db.match.findFirst({ where: { userId, resumeId, jobId }, select: { id: true, report: true } });
  // A stored report is reused; only missing pairs cost a new match run.
  if (existing) return { id: existing.id, report: existing.report as unknown as MatchReport };
  return runMatch(userId, resumeId, jobId);
}

export async function compare(userId: string, input: { mode: "resume-vs-jobs"; resumeId: string; jobIds: string[] } | { mode: "resumes-vs-job"; jobId: string; resumeIds: string[] }): Promise<CompareRow[]> {
  const resumeIds = input.mode === "resume-vs-jobs" ? [input.resumeId] : input.resumeIds;
  const jobIds = input.mode === "resume-vs-jobs" ? input.jobIds : [input.jobId];
  const [resumes, jobs] = await Promise.all([
    db.resume.findMany({ where: { userId, id: { in: resumeIds } }, select: { id: true, label: true, createdAt: true } }),
    db.job.findMany({ where: { userId, id: { in: jobIds } }, select: { id: true, company: true, role: true } }),
  ]);
  if (resumes.length !== new Set(resumeIds).size || jobs.length !== new Set(jobIds).size) throw new HttpError(404, "One of those resumes or jobs doesn't exist or isn't yours.");

  const rows: CompareRow[] = [];
  // Sequential on purpose: each new match may call the embedding API, which is rate-limited per minute.
  for (const r of resumes)
    for (const j of jobs) {
      const { id, report } = await scoreFor(userId, r.id, j.id);
      const isJobRow = input.mode === "resume-vs-jobs";
      rows.push({
        id: isJobRow ? j.id : r.id,
        name: isJobRow ? j.company : r.label,
        sub: isJobRow ? j.role : `saved ${r.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
        score: report.score,
        matchId: id,
        missingMust: report.missingMust.map((s) => s.label),
      });
    }
  await track("COMPARE_RUN", userId);
  return rows.sort((a, b) => b.score - a.score);
}
