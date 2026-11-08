import { NextResponse } from "next/server";
import { z } from "zod";
import { handleSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { importHandle, listProfiles } from "@/server/profiles";

const bodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.enum(["GITHUB", "LEETCODE", "CODEFORCES"]), handle: handleSchema }),
  z.object({ kind: z.literal("PORTFOLIO"), handle: z.string().trim().min(4, "Enter your portfolio link.").max(300) }),
]);

export const GET = withUser(async (_req, userId) => NextResponse.json({ profiles: await listProfiles(userId) }));

export const POST = withUser(async (req, userId) => {
  const { kind, handle } = bodySchema.parse(await readJson(req));
  const items = await importHandle(userId, kind, handle);
  return NextResponse.json({ kind, handle, items });
});
