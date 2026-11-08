import { z } from "zod";
import type { Board } from "./boards";

export interface Opening {
  /** board:slug:jobId, stable so a saved opening isn't saved twice. */
  id: string;
  company: string;
  role: string;
  location: string;
  url: string;
  /** ISO date. Greenhouse only exposes "last updated", which is labelled as such. */
  postedAt: string | null;
  dateKind: "posted" | "updated";
  source: string;
  /** Plain-text description when the board includes it in the listing. */
  description: string | null;
}

export const greenhouseListSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      absolute_url: z.string(),
      updated_at: z.string().nullable().optional(),
      first_published: z.string().nullable().optional(),
      location: z.object({ name: z.string().nullable().optional() }).nullable().optional(),
    }),
  ),
});

export const leverListSchema = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    hostedUrl: z.string(),
    createdAt: z.number().optional(),
    descriptionPlain: z.string().optional(),
    categories: z.object({ location: z.string().optional(), commitment: z.string().optional() }).optional(),
    workplaceType: z.string().optional(),
  }),
);

export const ashbyListSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      jobUrl: z.string(),
      location: z.string().optional(),
      isRemote: z.boolean().optional(),
      publishedAt: z.string().optional(),
      descriptionPlain: z.string().optional(),
      employmentType: z.string().optional(),
      isListed: z.boolean().optional(),
    }),
  ),
});

const source = (b: Board, host: string) => `${host}/${b.slug}`;

export function fromGreenhouse(b: Board, data: z.infer<typeof greenhouseListSchema>): Opening[] {
  return data.jobs.map((j) => ({
    id: `gh:${b.slug}:${j.id}`,
    company: b.company,
    role: j.title.trim(),
    location: j.location?.name?.trim() || "Not stated",
    url: j.absolute_url,
    postedAt: j.first_published ?? j.updated_at ?? null,
    dateKind: j.first_published ? "posted" : "updated",
    source: source(b, "boards.greenhouse.io"),
    description: null,
  }));
}

export function fromLever(b: Board, data: z.infer<typeof leverListSchema>): Opening[] {
  return data.map((j) => ({
    id: `lv:${b.slug}:${j.id}`,
    company: b.company,
    role: j.text.trim(),
    location: [j.categories?.location, j.workplaceType === "remote" ? "Remote" : null].filter(Boolean).join(" · ") || "Not stated",
    url: j.hostedUrl,
    postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
    dateKind: "posted",
    source: source(b, "jobs.lever.co"),
    description: j.descriptionPlain?.slice(0, 12_000) ?? null,
  }));
}

export function fromAshby(b: Board, data: z.infer<typeof ashbyListSchema>): Opening[] {
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => ({
      id: `ab:${b.slug}:${j.id}`,
      company: b.company,
      role: j.title.trim(),
      location: [j.location, j.isRemote ? "Remote" : null].filter(Boolean).join(" · ") || "Not stated",
      url: j.jobUrl,
      postedAt: j.publishedAt ?? null,
      dateKind: "posted",
      source: source(b, "jobs.ashbyhq.com"),
      description: j.descriptionPlain?.slice(0, 12_000) ?? null,
    }));
}

/** Greenhouse descriptions arrive as escaped HTML. */
export function htmlToText(html: string): string {
  const unescaped = html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  return unescaped
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    // Greenhouse double-escapes ampersands.
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}
