import { NextResponse } from "next/server";
import { HttpError } from "@/server/errors";
import { extractResumeFile } from "@/server/extract";
import { withUser } from "@/server/http";
import { importLinkedinText } from "@/server/profiles";

export const POST = withUser(async (req, userId) => {
  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Upload the LinkedIn PDF as a file.");
  });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose your LinkedIn PDF.");
  const extracted = await extractResumeFile(file);
  if (extracted.facts.kind !== "PDF") throw new HttpError(415, "LinkedIn's export is a PDF. Use More, then Save to PDF, on your profile.");
  const items = await importLinkedinText(userId, extracted.text);
  return NextResponse.json({ kind: "LINKEDIN_PDF", handle: "LinkedIn PDF", items });
});
