import { NextResponse } from "next/server";
import { compareSchema } from "@/lib/validation";
import { compare } from "@/server/compare";
import { readJson, withUser } from "@/server/http";
import { enforceLimit } from "@/server/usage";

export const POST = withUser(async (req, userId) => {
  const input = compareSchema.parse(await readJson(req));
  await enforceLimit("COMPARE_RUN", userId);
  return NextResponse.json({ rows: await compare(userId, input) });
});
