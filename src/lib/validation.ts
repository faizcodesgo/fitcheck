import { z } from "zod";
import { TRACK_IDS } from "@/lib/builder/tracks";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")).pipe(z.string().max(160));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(200),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: emailSchema,
  password: z.string().min(8, "Use at least 8 characters.").max(200),
});

export const idSchema = z.string().trim().min(10).max(40).regex(/^[a-z0-9]+$/i, "Invalid id.");

export const JD_MIN = 200;
export const JD_MAX = 20_000;

export const jobInputSchema = z.object({
  company: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(160).optional().default(""),
  sourceUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.url({ protocol: /^https?$/, message: "Links must start with http:// or https://" }).optional()),
  text: z.string().trim().min(JD_MIN, `Paste the full job description (at least ${JD_MIN} characters).`).max(JD_MAX, "That's longer than any real JD. Paste just the job description."),
  resumeId: idSchema,
});

export const STATUSES = ["SAVED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"] as const;

export const jobPatchSchema = z
  .object({
    status: z.enum(STATUSES).optional(),
    appliedAt: z.iso.date().nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    resumeId: idSchema.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export const traysSchema = z.object({
  have: z.array(z.string().max(60)).max(40),
  learn: z.array(z.string().max(60)).max(40),
});

export const suggestionDecisionSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED", "PENDING"]),
  values: z.array(z.string().trim().max(40)).max(8).optional().default([]),
});

export const resumeLabelSchema = z.string().trim().min(1, "Give this version a name.").max(60);

export const trackSchema = z.enum(TRACK_IDS);

export const handleSchema = z
  .string()
  .trim()
  .min(1, "Enter a username.")
  .max(40)
  .regex(/^[A-Za-z0-9_.-]+$/, "Usernames only have letters, numbers, dots, dashes and underscores.");

export const compareSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("resume-vs-jobs"), resumeId: idSchema, jobIds: z.array(idSchema).min(1).max(6) }),
  z.object({ mode: z.literal("resumes-vs-job"), jobId: idSchema, resumeIds: z.array(idSchema).min(1).max(6) }),
]);

export const builderInputSchema = z.object({ track: trackSchema, baseResumeId: idSchema.nullable() });
