import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { aiAvailable, embed, QuotaError, toVectorLiteral } from "./gemini";

type Table = "ResumeChunk" | "JobRequirement";

/**
 * Embeds rows that don't have a vector yet and stores them in pgvector. Vectors are computed once
 * per line, so re-running a match costs no API calls. Returns false if embeddings are unavailable
 * (no key, quota, outage); callers then fall back to word overlap.
 */
export async function ensureEmbeddings(table: Table, rows: { id: string; text: string }[]): Promise<boolean> {
  if (!aiAvailable()) return false;
  if (rows.length === 0) return true;
  try {
    const vectors = await embed(rows.map((r) => r.text));
    const values = Prisma.join(rows.map((r, i) => Prisma.sql`(${r.id}, ${toVectorLiteral(vectors[i]!)}::vector)`));
    await db.$executeRaw`UPDATE ${Prisma.raw(`"${table}"`)} AS t SET embedding = v.e FROM (VALUES ${values}) AS v(id, e) WHERE t.id = v.id`;
    return true;
  } catch (err) {
    if (!(err instanceof QuotaError)) console.error("embedding failed", err);
    return false;
  }
}

export async function missingEmbeddings(table: Table, where: { resumeId?: string; jobId?: string }): Promise<{ id: string; text: string }[]> {
  if (where.resumeId) return db.$queryRaw`SELECT id, text FROM "ResumeChunk" WHERE "resumeId" = ${where.resumeId} AND embedding IS NULL ORDER BY position`;
  if (where.jobId && table === "JobRequirement") return db.$queryRaw`SELECT id, text FROM "JobRequirement" WHERE "jobId" = ${where.jobId} AND embedding IS NULL ORDER BY kind, position`;
  return [];
}

export interface NearestRow {
  kind: "MUST" | "NICE" | "RESPONSIBILITY";
  position: number;
  text: string;
  similarity: number;
}

/**
 * For each requirement of the job, the single closest line of the resume by cosine distance
 * (pgvector's <=> operator), via a LATERAL join so Postgres does the nearest-neighbour search.
 */
export async function nearestLines(jobId: string, resumeId: string): Promise<NearestRow[]> {
  const rows = await db.$queryRaw<{ kind: NearestRow["kind"]; position: number; text: string; similarity: number }[]>`
    SELECT r.kind, r.position, c.text, 1 - (r.embedding <=> c.embedding) AS similarity
    FROM "JobRequirement" r
    CROSS JOIN LATERAL (
      SELECT ch.text, ch.embedding FROM "ResumeChunk" ch
      WHERE ch."resumeId" = ${resumeId} AND ch.embedding IS NOT NULL
        -- A responsibility is evidenced by work you did, not by a list of skill names.
        AND (r.kind <> 'RESPONSIBILITY' OR ch.section IN ('EXPERIENCE', 'PROJECTS', 'ACHIEVEMENTS', 'SUMMARY', 'OTHER'))
      ORDER BY ch.embedding <=> r.embedding
      LIMIT 1
    ) c
    WHERE r."jobId" = ${jobId} AND r.embedding IS NOT NULL`;
  return rows.map((r) => ({ ...r, similarity: Math.round(Number(r.similarity) * 1000) / 1000 }));
}
