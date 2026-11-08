import { NextResponse } from "next/server";
import { builderInputSchema } from "@/lib/validation";
import { buildFor } from "@/server/builder";
import { readJson, withUser } from "@/server/http";

export const POST = withUser(async (req, userId) => {
  const { track, baseResumeId } = builderInputSchema.parse(await readJson(req));
  return NextResponse.json({ built: await buildFor(userId, track, baseResumeId) });
});
