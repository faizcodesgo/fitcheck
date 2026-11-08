import { z } from "zod";

export const EXPERIENCE_LEVELS = ["internship", "fresher", "junior", "mid", "senior"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

const shortText = z.string().trim().min(1).max(160);

/** What Gemini must return for a JD. Anything else is rejected and the rules extractor takes over. */
export const aiJobSchema = z.object({
  company: z.string().trim().max(120).nullable(),
  role: z.string().trim().max(160).nullable(),
  mustHave: z.array(shortText).max(40),
  niceToHave: z.array(shortText).max(40),
  experienceLevel: z.enum(EXPERIENCE_LEVELS),
  minYears: z.number().int().min(0).max(30).nullable(),
  responsibilities: z.array(z.string().trim().min(3).max(300)).max(20),
  keywords: z.array(shortText).max(60),
});
export type AiJob = z.infer<typeof aiJobSchema>;

/** Stored form: skills are canonical keys, the original spelling is kept for display. */
export interface ExtractedJob {
  company: string | null;
  role: string | null;
  mustHave: SkillRef[];
  niceToHave: SkillRef[];
  experienceLevel: ExperienceLevel;
  minYears: number | null;
  responsibilities: string[];
  keywords: string[];
}

export interface SkillRef {
  key: string;
  label: string;
  /** The JD's own wording, which is what an ATS keyword scan looks for. */
  said: string;
}

export const aiJobJsonSchema = {
  type: "object",
  properties: {
    company: { type: ["string", "null"], description: "Hiring company name as written, or null if not stated." },
    role: { type: ["string", "null"], description: "Job title as written, or null." },
    mustHave: { type: "array", items: { type: "string" }, description: "Skills or technologies the JD requires. One skill per item, short (e.g. 'React', 'SQL')." },
    niceToHave: { type: "array", items: { type: "string" }, description: "Skills listed as preferred, bonus, good to have, or plus." },
    experienceLevel: { type: "string", enum: [...EXPERIENCE_LEVELS] },
    minYears: { type: ["integer", "null"], description: "Minimum years of experience if stated, else null." },
    responsibilities: { type: "array", items: { type: "string" }, description: "What the person will do, one short sentence each, at most 10." },
    keywords: { type: "array", items: { type: "string" }, description: "Important terms an ATS would scan for: domain words, methods, tools. Single words or short phrases." },
  },
  required: ["company", "role", "mustHave", "niceToHave", "experienceLevel", "minYears", "responsibilities", "keywords"],
} as const;
