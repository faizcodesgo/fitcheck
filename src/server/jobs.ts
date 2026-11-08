import { Prisma, type ApplicationStatus } from "@/generated/prisma/client";
import { normaliseJob } from "@/lib/jd/normalise";
import { extractJobByRules } from "@/lib/jd/rules";
import { aiJobJsonSchema, aiJobSchema, type ExtractedJob } from "@/lib/jd/schema";
import { skillQueryText } from "@/lib/skills/related";
import { findOwned } from "./access";
import { db } from "./db";
import { ensureEmbeddings } from "./embeddings";
import { HttpError } from "./errors";
import { aiAvailable, generateJson, QuotaError } from "./gemini";

const PROMPT = `You read job descriptions for Indian students applying to internships and placements.
Extract only what the job description actually says. Never add skills it doesn't mention.
- mustHave: skills, languages, tools or knowledge listed as required. One short item each ("React", "SQL", "Data structures").
- niceToHave: items marked preferred, bonus, good to have, plus, or nice to have.
- A skill should appear in only one list.
- experienceLevel: internship if it's an internship; fresher for new-grad or 0-1 years; junior 1-2; mid 3-5; senior 6+.
- responsibilities: what the person will do day to day, one short sentence each, at most 10.
- keywords: other terms an ATS would scan for (domain words like "payments", methods like "code review"). Exclude the skills above.
Job description:
"""
`;

export interface ExtractResult {
  job: ExtractedJob;
  extractor: "ai" | "rules";
  /** Set when the AI was skipped, so the UI can say why the extraction is simpler. */
  notice: string | null;
}

export async function extractJob(text: string): Promise<ExtractResult> {
  if (aiAvailable()) {
    try {
      const ai = await generateJson(`${PROMPT}${text}\n"""`, aiJobJsonSchema, aiJobSchema, { timeoutMs: 25_000, temperature: 0 });
      return { job: normaliseJob(ai, text), extractor: "ai", notice: null };
    } catch (err) {
      if (!(err instanceof QuotaError)) console.error("JD extraction failed, using rules", err);
      const notice =
        err instanceof QuotaError
          ? "Gemini's free daily quota is used up, so skills were read with the built-in rules. Results are simpler but nothing is made up."
          : "The AI reader didn't answer in time, so skills were read with the built-in rules.";
      return { job: normaliseJob(extractJobByRules(text), text), extractor: "rules", notice };
    }
  }
  return { job: normaliseJob(extractJobByRules(text), text), extractor: "rules", notice: "No Gemini key is set, so skills were read with the built-in rules." };
}

function requirementRows(job: ExtractedJob) {
  return [
    ...job.mustHave.map((s, position) => ({ kind: "MUST" as const, position, text: skillQueryText(s.label, s.key) })),
    ...job.niceToHave.map((s, position) => ({ kind: "NICE" as const, position, text: skillQueryText(s.label, s.key) })),
    ...job.responsibilities.map((text, position) => ({ kind: "RESPONSIBILITY" as const, position, text })),
  ];
}

export interface NewJob {
  company: string;
  role: string;
  text: string;
  sourceUrl?: string;
  resumeId?: string | null;
}

export async function createJob(userId: string, input: NewJob) {
  const { job, extractor, notice } = await extractJob(input.text);
  const created = await db.job.create({
    data: {
      userId,
      company: (input.company || job.company || "Unnamed company").slice(0, 120),
      role: (input.role || job.role || "Role not stated").slice(0, 160),
      sourceUrl: input.sourceUrl ?? null,
      rawText: input.text,
      extracted: job as unknown as Prisma.InputJsonValue,
      extractor,
      resumeId: input.resumeId ?? null,
      requirements: { create: requirementRows(job) },
    },
    select: { id: true, requirements: { select: { id: true, text: true } } },
  });
  await ensureEmbeddings("JobRequirement", created.requirements);
  return { id: created.id, notice };
}

export function getJob(userId: string, id: string) {
  return findOwned(db.job, userId, id, "job");
}

export function listJobs(userId: string) {
  return db.job.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      company: true,
      role: true,
      status: true,
      appliedAt: true,
      createdAt: true,
      sourceUrl: true,
      resumeId: true,
      matches: { select: { id: true, score: true, resumeId: true, updatedAt: true }, orderBy: { updatedAt: "desc" } },
    },
  });
}

export async function updateJob(
  userId: string,
  id: string,
  patch: { status?: ApplicationStatus; appliedAt?: string | null; notes?: string | null; resumeId?: string | null },
) {
  if (patch.resumeId) await findOwned(db.resume, userId, patch.resumeId, "resume");
  const data: Prisma.JobUncheckedUpdateManyInput = {};
  if (patch.status) data.status = patch.status;
  if (patch.notes !== undefined) data.notes = patch.notes;
  if (patch.resumeId !== undefined) data.resumeId = patch.resumeId;
  if (patch.appliedAt !== undefined) data.appliedAt = patch.appliedAt ? new Date(`${patch.appliedAt}T00:00:00Z`) : null;
  // Moving a card to Applied stamps today's date unless the student already set one.
  if (patch.status === "APPLIED" && patch.appliedAt === undefined) {
    const current = await getJob(userId, id);
    if (!current.appliedAt) data.appliedAt = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  }
  const { count } = await db.job.updateMany({ where: { id, userId }, data });
  if (count === 0) throw new HttpError(404, "That job doesn't exist or isn't yours.");
}

export async function deleteJob(userId: string, id: string) {
  const { count } = await db.job.deleteMany({ where: { id, userId } });
  if (count === 0) throw new HttpError(404, "That job doesn't exist or isn't yours.");
}
