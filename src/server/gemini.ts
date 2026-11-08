import { ApiError, GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from "@google/genai";
import type { z } from "zod";

const FALLBACK_MODELS = ["gemini-flash-latest"];
const EMBED_MODEL = "gemini-embedding-001";
export const EMBED_DIMS = 768;
const EMBED_BATCH = 90;
const RETRYABLE = new Set([500, 502, 503, 504]);

/** The free tier's daily or per-minute cap was hit. Callers show a specific message for this. */
export class QuotaError extends Error {
  constructor() {
    super("Gemini quota reached");
  }
}

export function aiAvailable(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function ai(): GoogleGenAI {
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

function modelsToTry(): string[] {
  const primary = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
  return [primary, ...FALLBACK_MODELS.filter((m) => m !== primary)];
}

function isTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
}

/**
 * Structured generation with a JSON schema, validated by zod on the way out. Tries the primary model,
 * then the fallback on server errors. A 429 on every model becomes a QuotaError.
 */
export async function generateJson<T>(prompt: string, jsonSchema: object, schema: z.ZodType<T>, opts: { timeoutMs?: number; temperature?: number } = {}): Promise<T> {
  const deadline = Date.now() + (opts.timeoutMs ?? 25_000);
  let lastError: unknown = null;
  let quotaHits = 0;
  for (const model of modelsToTry()) {
    const remaining = deadline - Date.now();
    if (remaining < 2_000) break;
    const config: GenerateContentConfig = {
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      temperature: opts.temperature ?? 0.2,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      abortSignal: AbortSignal.timeout(Math.min(remaining, 18_000)),
    };
    try {
      const res = await ai().models.generateContent({ model, contents: [{ role: "user", parts: [{ text: prompt }] }], config });
      const parsed = schema.safeParse(JSON.parse(res.text ?? "null"));
      if (parsed.success) return parsed.data;
      lastError = new Error(`Model output failed validation: ${parsed.error.issues[0]?.message}`);
    } catch (err) {
      lastError = err;
      if (err instanceof ApiError && err.status === 429) quotaHits++;
      else if (!(err instanceof ApiError && RETRYABLE.has(err.status)) && !isTimeout(err) && !(err instanceof SyntaxError)) break;
    }
  }
  if (quotaHits > 0 && quotaHits === modelsToTry().length) throw new QuotaError();
  throw lastError ?? new Error("Gemini timed out");
}

/** Embeds texts in batches. Returns one 768-dim vector per input, in order. */
export async function embed(texts: readonly string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH).map((t) => t.slice(0, 2000));
    try {
      const res = await ai().models.embedContent({
        model: EMBED_MODEL,
        contents: batch,
        config: { outputDimensionality: EMBED_DIMS, taskType: "SEMANTIC_SIMILARITY", abortSignal: AbortSignal.timeout(20_000) },
      });
      const vectors = res.embeddings?.map((e) => e.values ?? []) ?? [];
      if (vectors.length !== batch.length || vectors.some((v) => v.length !== EMBED_DIMS)) throw new Error("Embedding response had the wrong shape");
      out.push(...vectors);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) throw new QuotaError();
      throw err;
    }
  }
  return out;
}

/** pgvector's text format: "[0.1,0.2,...]". */
export function toVectorLiteral(v: readonly number[]): string {
  return `[${v.map((x) => (Number.isFinite(x) ? x.toFixed(6) : "0")).join(",")}]`;
}
