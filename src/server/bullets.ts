import { z } from "zod";
import { checkRewrite, fillPlaceholders, placeholdersIn } from "@/lib/bullets/fabrication";
import { fallbackRewrite } from "@/lib/bullets/fallback";
import type { ExtractedJob } from "@/lib/jd/schema";
import { replaceLines, resumeChunks } from "@/lib/resume/chunks";
import { improvableBullets } from "@/lib/resume/sections";
import type { ParsedResume } from "@/lib/resume/types";
import { findOwned } from "./access";
import { db } from "./db";
import { HttpError } from "./errors";
import { aiAvailable, generateJson, QuotaError } from "./gemini";
import { saveGenerated } from "./resumes";
import { track } from "./usage";

const MAX_BULLETS = 8;

const rewriteSchema = z.object({
  rewrites: z.array(z.object({ id: z.number().int(), rewrite: z.string().trim().min(10).max(400), why: z.string().trim().max(200) })),
});

const rewriteJsonSchema = {
  type: "object",
  properties: {
    rewrites: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "integer" },
          rewrite: { type: "string" },
          why: { type: "string", description: "One short sentence on what changed." },
        },
        required: ["id", "rewrite", "why"],
      },
    },
  },
  required: ["rewrites"],
};

function prompt(bullets: { id: number; text: string }[], job: ExtractedJob | null): string {
  const target = job
    ? `The student is applying for "${job.role ?? "this role"}". Where a bullet genuinely describes the same work, use the job's wording: ${[...job.mustHave, ...job.niceToHave].map((s) => s.said).join(", ")}.`
    : "";
  return `Rewrite each resume bullet of a college student to be stronger.
Rules, in order of importance:
1. NEVER add a skill, tool, technology, number, metric, team size or outcome that the original bullet does not state.
2. Where a number or result would help but isn't given, insert a placeholder in square brackets for the student to fill, like [X%], [N users] or [what changed].
3. Start with a strong past-tense action verb that keeps the same claim: "Helped" may become "Contributed to", never "Led".
4. One sentence, under 30 words. Keep every technology the original names.
5. If a bullet is already strong, return it unchanged.
${target}
Bullets (JSON): ${JSON.stringify(bullets)}`;
}

interface Candidate {
  position: number;
  original: string;
  rewrite: string;
  why: string;
}

/** Keeps a rewrite only if it passes the no-fabrication rule; otherwise falls back to the safe rule-based version. */
function vetted(position: number, original: string, ai: { rewrite: string; why: string } | undefined): Candidate | null {
  if (ai && ai.rewrite.trim() !== original.trim()) {
    const check = checkRewrite(original, ai.rewrite);
    if (check.ok) return { position, original, rewrite: ai.rewrite, why: ai.why };
  }
  const fb = fallbackRewrite(original);
  return fb ? { position, original, rewrite: fb.rewrite, why: fb.why } : null;
}

export async function suggestBullets(userId: string, matchId: string) {
  const match = await db.match.findFirst({ where: { id: matchId, userId }, include: { resume: true, job: { select: { extracted: true } } } });
  if (!match) throw new HttpError(404, "That report doesn't exist or isn't yours.");
  const parsed = match.resume.parsed as unknown as ParsedResume;
  const chunks = resumeChunks(parsed);
  const positionOf = new Map<string, number>(chunks.map((c) => [c.text, c.position]));
  const bullets = improvableBullets(parsed)
    .slice(0, MAX_BULLETS)
    .map((b, id) => ({ id, text: b.text, position: positionOf.get(b.text) ?? -1 }))
    .filter((b) => b.position >= 0);
  if (bullets.length === 0) throw new HttpError(422, "This resume has no bullet points under Experience or Projects to improve.");

  let aiById = new Map<number, { rewrite: string; why: string }>();
  let notice: string | null = null;
  if (aiAvailable()) {
    try {
      const out = await generateJson(prompt(bullets.map(({ id, text }) => ({ id, text })), match.job.extracted as unknown as ExtractedJob), rewriteJsonSchema, rewriteSchema, { timeoutMs: 30_000, temperature: 0.4 });
      aiById = new Map(out.rewrites.map((r) => [r.id, r]));
    } catch (err) {
      if (!(err instanceof QuotaError)) console.error("bullet rewrite failed", err);
      notice = err instanceof QuotaError ? "Gemini's free quota is used up, so these are simpler rule-based suggestions." : "The AI didn't answer in time, so these are simpler rule-based suggestions.";
    }
  } else notice = "No Gemini key is set, so these are rule-based suggestions.";

  const candidates = bullets.map((b) => vetted(b.position, b.text, aiById.get(b.id))).filter((c): c is Candidate => c !== null);
  await db.$transaction([
    db.bulletSuggestion.deleteMany({ where: { resumeId: match.resumeId, matchId: match.id, status: "PENDING" } }),
    ...candidates.map((c) =>
      db.bulletSuggestion.upsert({
        where: { resumeId_matchId_position: { resumeId: match.resumeId, matchId: match.id, position: c.position } },
        create: { resumeId: match.resumeId, matchId: match.id, ...c },
        update: { original: c.original, rewrite: c.rewrite, why: c.why, status: "PENDING", finalText: null },
      }),
    ),
  ]);
  await track("BULLETS_SUGGESTED", userId);
  return { count: candidates.length, notice };
}

export function listSuggestions(userId: string, matchId: string) {
  return db.bulletSuggestion.findMany({ where: { matchId, resume: { userId } }, orderBy: { position: "asc" } });
}

export async function decideSuggestion(userId: string, id: string, decision: "ACCEPTED" | "REJECTED" | "PENDING", values: string[]) {
  const s = await db.bulletSuggestion.findFirst({ where: { id, resume: { userId } } });
  if (!s) throw new HttpError(404, "That suggestion doesn't exist or isn't yours.");
  if (decision !== "ACCEPTED") {
    await db.bulletSuggestion.update({ where: { id }, data: { status: decision, finalText: null } });
    return { finalText: null };
  }
  const blanks = placeholdersIn(s.rewrite).length;
  if (values.filter((v) => v.trim()).length < blanks) throw new HttpError(422, "Fill in every blank with your real number or detail before accepting.");
  // Re-checked here so a tampered request can't slip a fabricated rewrite past the rule.
  if (!checkRewrite(s.original, s.rewrite).ok) throw new HttpError(422, "This suggestion adds something your original bullet didn't say, so it can't be accepted.");
  const finalText = fillPlaceholders(s.rewrite, values);
  await db.bulletSuggestion.update({ where: { id }, data: { status: "ACCEPTED", finalText } });
  await track("BULLET_ACCEPTED", userId);
  return { finalText };
}

/** Creates a new resume version with every accepted rewrite swapped in. The original version is untouched. */
export async function saveRevision(userId: string, matchId: string, label: string) {
  const match = await db.match.findFirst({ where: { id: matchId, userId }, select: { resumeId: true } });
  if (!match) throw new HttpError(404, "That report doesn't exist or isn't yours.");
  const resume = await findOwned(db.resume, userId, match.resumeId, "resume");
  const accepted = await db.bulletSuggestion.findMany({ where: { matchId, status: "ACCEPTED", finalText: { not: null } } });
  if (accepted.length === 0) throw new HttpError(422, "Accept at least one rewrite first.");
  const next = replaceLines(resume.parsed as unknown as ParsedResume, new Map(accepted.map((a) => [a.position, a.finalText!])));
  return saveGenerated(userId, label, next, "REVISION", resume.track);
}
