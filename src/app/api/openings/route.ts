import { NextResponse } from "next/server";
import { openingFiltersSchema } from "@/lib/openings/filters";
import { withUser } from "@/server/http";
import { searchOpenings } from "@/server/openings";

export const GET = withUser(async (req, userId) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const filters = openingFiltersSchema.parse(params);
  return NextResponse.json(await searchOpenings(userId, filters, params.fresh === "1"));
});
