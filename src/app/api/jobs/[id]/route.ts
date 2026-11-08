import { NextResponse } from "next/server";
import { idSchema, jobPatchSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { deleteJob, updateJob } from "@/server/jobs";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withUser<Ctx>(async (req, userId, { params }) => {
  const id = idSchema.parse((await params).id);
  await updateJob(userId, id, jobPatchSchema.parse(await readJson(req)));
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, userId, { params }) => {
  await deleteJob(userId, idSchema.parse((await params).id));
  return NextResponse.json({ ok: true });
});
