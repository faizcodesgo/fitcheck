import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema, resumeLabelSchema } from "@/lib/validation";
import { saveRevision } from "@/server/bullets";
import { readJson, withUser } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (req, userId, { params }) => {
  const { label } = z.object({ label: resumeLabelSchema }).parse(await readJson(req));
  const saved = await saveRevision(userId, idSchema.parse((await params).id), label);
  return NextResponse.json(saved, { status: 201 });
});
