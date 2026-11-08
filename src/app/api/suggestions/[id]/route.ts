import { NextResponse } from "next/server";
import { idSchema, suggestionDecisionSchema } from "@/lib/validation";
import { decideSuggestion } from "@/server/bullets";
import { readJson, withUser } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withUser<Ctx>(async (req, userId, { params }) => {
  const { decision, values } = suggestionDecisionSchema.parse(await readJson(req));
  return NextResponse.json(await decideSuggestion(userId, idSchema.parse((await params).id), decision, values));
});
