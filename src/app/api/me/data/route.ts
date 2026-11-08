import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteAllData } from "@/server/account";
import { readJson, withUser } from "@/server/http";

const schema = z.object({ scope: z.enum(["data", "account"]), confirm: z.literal("delete", { message: 'Type "delete" to confirm.' }) });

export const DELETE = withUser(async (req, userId) => {
  const { scope } = schema.parse(await readJson(req));
  await deleteAllData(userId, scope);
  return NextResponse.json({ ok: true });
});
