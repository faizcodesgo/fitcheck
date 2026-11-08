import { NextResponse } from "next/server";
import { z } from "zod";
import { PROFILE_KINDS } from "@/lib/profiles/types";
import { withUser } from "@/server/http";
import { removeProfile } from "@/server/profiles";

type Ctx = { params: Promise<{ kind: string }> };

export const DELETE = withUser<Ctx>(async (_req, userId, { params }) => {
  await removeProfile(userId, z.enum(PROFILE_KINDS).parse((await params).kind));
  return NextResponse.json({ ok: true });
});
