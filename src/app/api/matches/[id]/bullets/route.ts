import { NextResponse } from "next/server";
import { idSchema } from "@/lib/validation";
import { listSuggestions, suggestBullets } from "@/server/bullets";
import { withUser } from "@/server/http";
import { enforceLimit } from "@/server/usage";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withUser<Ctx>(async (_req, userId, { params }) => {
  return NextResponse.json({ suggestions: await listSuggestions(userId, idSchema.parse((await params).id)) });
});

export const POST = withUser<Ctx>(async (_req, userId, { params }) => {
  const id = idSchema.parse((await params).id);
  await enforceLimit("BULLETS_SUGGESTED", userId);
  const result = await suggestBullets(userId, id);
  return NextResponse.json({ ...result, suggestions: await listSuggestions(userId, id) });
});
