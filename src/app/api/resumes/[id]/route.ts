import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema, resumeLabelSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { deleteResume, renameResume } from "@/server/resumes";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withUser<Ctx>(async (req, userId, { params }) => {
  const id = idSchema.parse((await params).id);
  const { label } = z.object({ label: resumeLabelSchema }).parse(await readJson(req));
  await renameResume(userId, id, label);
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, userId, { params }) => {
  await deleteResume(userId, idSchema.parse((await params).id));
  return NextResponse.json({ ok: true });
});
