import type { UsageEventType } from "@/generated/prisma/client";
import { db } from "./db";
import { HttpError } from "./errors";

/** Fire-and-forget counter: event type and time only. Tracking must never break the action being tracked. */
export async function track(type: UsageEventType, userId: string | null): Promise<void> {
  try {
    await db.usageEvent.create({ data: { type, userId } });
  } catch (err) {
    console.error("usage tracking failed", err);
  }
}

/** Per-user hourly caps on the actions that cost an AI call or an outside request. */
const HOURLY_LIMIT: Partial<Record<UsageEventType, number>> = {
  RESUME_UPLOAD: 20,
  JOB_ADDED: 40,
  MATCH_RUN: 80,
  BULLETS_SUGGESTED: 20,
  PROFILE_IMPORT: 30,
  RESUME_BUILT: 40,
  OPENINGS_SEARCH: 30,
  COMPARE_RUN: 20,
};

const ACTION_LABEL: Partial<Record<UsageEventType, string>> = {
  RESUME_UPLOAD: "resume uploads",
  JOB_ADDED: "new job descriptions",
  MATCH_RUN: "match reports",
  BULLETS_SUGGESTED: "bullet suggestions",
  PROFILE_IMPORT: "profile imports",
  RESUME_BUILT: "resume builds",
  OPENINGS_SEARCH: "openings searches",
  COMPARE_RUN: "comparisons",
};

export async function enforceLimit(type: UsageEventType, userId: string): Promise<void> {
  const limit = HOURLY_LIMIT[type];
  if (!limit) return;
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const used = await db.usageEvent.count({ where: { type, userId, createdAt: { gte: since } } });
  if (used >= limit) throw new HttpError(429, `You've hit the limit of ${limit} ${ACTION_LABEL[type] ?? "requests"} an hour. Try again in a little while.`);
}
