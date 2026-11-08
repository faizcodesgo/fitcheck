import { z } from "zod";
import type { ProfileItem } from "./types";

export const leetcodeSchema = z.object({
  data: z.object({
    matchedUser: z
      .object({
        username: z.string(),
        submitStatsGlobal: z.object({ acSubmissionNum: z.array(z.object({ difficulty: z.string(), count: z.number() })) }),
      })
      .nullable(),
    userContestRanking: z.object({ rating: z.number(), topPercentage: z.number().nullable(), attendedContestsCount: z.number() }).nullable().optional(),
  }),
});
export type LeetcodeResponse = z.infer<typeof leetcodeSchema>;

const n = (v: number) => Math.round(v).toLocaleString("en-IN");

export function leetcodeItems(res: LeetcodeResponse): ProfileItem[] | null {
  const user = res.data.matchedUser;
  if (!user) return null;
  const by = new Map(user.submitStatsGlobal.acSubmissionNum.map((s) => [s.difficulty, s.count]));
  const all = by.get("All") ?? 0;
  const items: ProfileItem[] = [];
  if (all > 0) {
    const med = by.get("Medium") ?? 0;
    const hard = by.get("Hard") ?? 0;
    items.push({
      id: "lc:solved",
      section: "ACHIEVEMENTS",
      title: `${n(all)} problems solved`,
      detail: `${n(by.get("Easy") ?? 0)} easy · ${n(med)} medium · ${n(hard)} hard`,
      line: `LeetCode: ${n(all)} problems solved (${n(med)} medium, ${n(hard)} hard)`,
      skills: ["dsa"],
      include: all >= 50,
      reason: all < 50 ? "Under 50 solved reads as a weak signal; tick it if you want it anyway" : undefined,
      weight: all,
    });
  }
  const contest = res.data.userContestRanking;
  if (contest && contest.attendedContestsCount > 0) {
    const top = contest.topPercentage != null ? ` (top ${contest.topPercentage.toFixed(contest.topPercentage < 10 ? 1 : 0)}%)` : "";
    items.push({
      id: "lc:rating",
      section: "ACHIEVEMENTS",
      title: `Contest rating ${n(contest.rating)}`,
      detail: `${contest.attendedContestsCount} contests`,
      line: `LeetCode contest rating ${n(contest.rating)}${top}`,
      skills: ["dsa"],
      include: true,
      weight: contest.rating,
    });
  }
  return items;
}

export const codeforcesSchema = z.object({
  status: z.literal("OK"),
  result: z.array(z.object({ handle: z.string(), rating: z.number().optional(), maxRating: z.number().optional(), rank: z.string().optional(), maxRank: z.string().optional() })),
});
export type CodeforcesResponse = z.infer<typeof codeforcesSchema>;

const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function codeforcesItems(res: CodeforcesResponse): ProfileItem[] {
  const u = res.result[0];
  if (!u || !u.rating) return [];
  const max = u.maxRating && u.maxRating > u.rating ? `, max ${u.maxRating}` : "";
  return [
    {
      id: "cf:rating",
      section: "ACHIEVEMENTS",
      title: `Rating ${u.rating}`,
      detail: u.rank ? title(u.rank) : "",
      line: `Codeforces rating ${u.rating}${max}${u.rank ? ` (${title(u.rank)})` : ""}`,
      skills: ["dsa"],
      include: true,
      weight: u.rating,
    },
  ];
}
