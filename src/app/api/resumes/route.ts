import { NextResponse } from "next/server";
import { resumeLabelSchema } from "@/lib/validation";
import { HttpError } from "@/server/errors";
import { extractResumeFile } from "@/server/extract";
import { withUser } from "@/server/http";
import { ingestUpload, listResumes } from "@/server/resumes";
import { enforceLimit, track } from "@/server/usage";

export const GET = withUser(async (_req, userId) => NextResponse.json({ resumes: await listResumes(userId) }));

export const POST = withUser(async (req, userId) => {
  await enforceLimit("RESUME_UPLOAD", userId);
  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Upload the resume as a file.");
  });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a PDF or DOCX file to upload.");
  const fallback = file.name.replace(/\.(pdf|docx)$/i, "").slice(0, 60) || "My resume";
  const label = resumeLabelSchema.parse(String(form.get("label") ?? "").trim() || fallback);
  const extracted = await extractResumeFile(file);
  const saved = await ingestUpload(userId, label, file.name, extracted);
  await track("RESUME_UPLOAD", userId);
  return NextResponse.json(saved, { status: 201 });
});
