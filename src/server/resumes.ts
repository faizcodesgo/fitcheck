import { Prisma, type FileKind, type ResumeOrigin } from "@/generated/prisma/client";
import { runAtsChecks, type FileFacts } from "@/lib/resume/ats";
import { renderPlainText, resumeChunks } from "@/lib/resume/chunks";
import { parseResumeSections } from "@/lib/resume/sections";
import type { AtsReport, ParsedResume } from "@/lib/resume/types";
import { findOwned } from "./access";
import { db } from "./db";
import { ensureEmbeddings } from "./embeddings";
import { HttpError } from "./errors";
import type { ExtractedFile } from "./extract";

export const MAX_RESUMES = 12;

function withLinks(parsed: ParsedResume, links: string[]): ParsedResume {
  const linkedin = links.find((l) => /linkedin\.com\/in\//i.test(l));
  const github = links.find((l) => /github\.com\/[\w-]+\/?$/i.test(l));
  return { ...parsed, contact: { ...parsed.contact, linkedin: parsed.contact.linkedin ?? linkedin ?? null, github: parsed.contact.github ?? github ?? null } };
}

async function uniqueLabel(userId: string, label: string): Promise<string> {
  const taken = new Set((await db.resume.findMany({ where: { userId }, select: { label: true } })).map((r) => r.label));
  if (!taken.has(label)) return label;
  for (let n = 2; n < 100; n++) if (!taken.has(`${label} (${n})`)) return `${label} (${n})`;
  return `${label} ${Date.now()}`;
}

interface NewResume {
  label: string;
  origin: ResumeOrigin;
  fileKind: FileKind;
  fileName: string | null;
  rawText: string;
  parsed: ParsedResume;
  ats: AtsReport;
  track?: string | null;
}

async function saveResume(userId: string, r: NewResume) {
  const count = await db.resume.count({ where: { userId } });
  if (count >= MAX_RESUMES) throw new HttpError(409, `You can keep up to ${MAX_RESUMES} resume versions. Delete an old one first.`);
  const label = await uniqueLabel(userId, r.label);
  const chunks = resumeChunks(r.parsed);
  const resume = await db.resume.create({
    data: {
      userId,
      label,
      origin: r.origin,
      fileKind: r.fileKind,
      fileName: r.fileName,
      rawText: r.rawText,
      parsed: r.parsed as unknown as Prisma.InputJsonValue,
      ats: r.ats as unknown as Prisma.InputJsonValue,
      track: r.track ?? null,
      chunks: { create: chunks.map((c) => ({ position: c.position, section: c.section, text: c.text })) },
    },
    select: { id: true, label: true, chunks: { select: { id: true, text: true }, orderBy: { position: "asc" } } },
  });
  // Embeddings are best-effort at upload; a match will retry any that are missing.
  await ensureEmbeddings("ResumeChunk", resume.chunks);
  return { id: resume.id, label: resume.label };
}

export async function ingestUpload(userId: string, label: string, fileName: string, file: ExtractedFile) {
  const parsed = withLinks(parseResumeSections(file.text), file.links);
  if (parsed.sections.length === 0 && file.text.replace(/\s/g, "").length < 200)
    throw new HttpError(422, "We couldn't read any text in that file. It's probably a scanned image; export it from Word or Google Docs instead.");
  const ats = runAtsChecks(file.text, parsed, file.facts);
  return saveResume(userId, { label, origin: "UPLOAD", fileKind: file.facts.kind === "DOCX" ? "DOCX" : "PDF", fileName: fileName.slice(0, 120), rawText: file.text, parsed, ats });
}

/** Saves a resume FitCheck generated (builder or accepted rewrites). Its ATS report is recomputed on the new text. */
export async function saveGenerated(userId: string, label: string, parsed: ParsedResume, origin: "BUILDER" | "REVISION", track: string | null) {
  const rawText = renderPlainText(parsed);
  const facts: FileFacts = { kind: "GENERATED", bytes: rawText.length, pages: 1 };
  const reparsed = { ...parseResumeSections(rawText), contact: parsed.contact };
  return saveResume(userId, { label, origin, fileKind: "GENERATED", fileName: null, rawText, parsed: reparsed, ats: runAtsChecks(rawText, reparsed, facts), track });
}

export function listResumes(userId: string) {
  return db.resume.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      label: true,
      origin: true,
      fileKind: true,
      fileName: true,
      track: true,
      createdAt: true,
      ats: true,
      matches: { select: { score: true, job: { select: { company: true, role: true } } }, orderBy: { score: "desc" }, take: 1 },
      _count: { select: { matches: true } },
    },
  });
}

export function getResume(userId: string, id: string) {
  return findOwned(db.resume, userId, id, "resume");
}

export async function renameResume(userId: string, id: string, label: string) {
  await getResume(userId, id);
  try {
    await db.resume.update({ where: { id }, data: { label } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new HttpError(409, "You already have a version with that name.");
    throw err;
  }
}

export async function deleteResume(userId: string, id: string) {
  const { count } = await db.resume.deleteMany({ where: { id, userId } });
  if (count === 0) throw new HttpError(404, "That resume doesn't exist or isn't yours.");
}
