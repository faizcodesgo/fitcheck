import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { saveOpening } from "@/server/openings";
import { enforceLimit } from "@/server/usage";

const schema = z.object({ openingId: z.string().min(3).max(120), resumeId: idSchema.nullable() });

export const POST = withUser(async (req, userId) => {
  const { openingId, resumeId } = schema.parse(await readJson(req));
  await enforceLimit("JOB_ADDED", userId);
  return NextResponse.json(await saveOpening(userId, openingId, resumeId), { status: 201 });
});
