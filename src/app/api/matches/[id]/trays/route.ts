import { NextResponse } from "next/server";
import { idSchema, traysSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { saveTrays } from "@/server/match";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = withUser<Ctx>(async (req, userId, { params }) => {
  const trays = await saveTrays(userId, idSchema.parse((await params).id), traysSchema.parse(await readJson(req)));
  return NextResponse.json({ trays });
});
