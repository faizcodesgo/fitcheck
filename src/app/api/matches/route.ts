import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { runMatch } from "@/server/match";
import { enforceLimit } from "@/server/usage";

export const POST = withUser(async (req, userId) => {
  const { resumeId, jobId } = z.object({ resumeId: idSchema, jobId: idSchema }).parse(await readJson(req));
  await enforceLimit("MATCH_RUN", userId);
  const { id } = await runMatch(userId, resumeId, jobId);
  return NextResponse.json({ id });
});
