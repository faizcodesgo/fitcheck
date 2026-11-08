import { NextResponse } from "next/server";
import { builderInputSchema, resumeLabelSchema } from "@/lib/validation";
import { saveBuilt } from "@/server/builder";
import { readJson, withUser } from "@/server/http";
import { enforceLimit } from "@/server/usage";

const schema = builderInputSchema.extend({ label: resumeLabelSchema });

export const POST = withUser(async (req, userId) => {
  const { track, baseResumeId, label } = schema.parse(await readJson(req));
  await enforceLimit("RESUME_BUILT", userId);
  return NextResponse.json(await saveBuilt(userId, track, baseResumeId, label), { status: 201 });
});
