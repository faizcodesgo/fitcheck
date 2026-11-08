import { NextResponse } from "next/server";
import { z } from "zod";
import { PROFILE_KINDS } from "@/lib/profiles/types";
import { readJson, withUser } from "@/server/http";
import { setItemIncluded } from "@/server/profiles";

const schema = z.object({ kind: z.enum(PROFILE_KINDS), itemId: z.string().min(1).max(120), include: z.boolean() });

export const PATCH = withUser(async (req, userId) => {
  const { kind, itemId, include } = schema.parse(await readJson(req));
  await setItemIncluded(userId, kind, itemId, include);
  return NextResponse.json({ ok: true });
});
