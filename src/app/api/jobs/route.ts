import { NextResponse } from "next/server";
import { jobInputSchema } from "@/lib/validation";
import { readJson, withUser } from "@/server/http";
import { createJob } from "@/server/jobs";
import { runMatch } from "@/server/match";
import { getResume } from "@/server/resumes";
import { enforceLimit, track } from "@/server/usage";

/** Adds a JD and immediately scores it against the chosen resume. */
export const POST = withUser(async (req, userId) => {
  const input = jobInputSchema.parse(await readJson(req));
  await enforceLimit("JOB_ADDED", userId);
  await getResume(userId, input.resumeId);
  const job = await createJob(userId, { company: input.company, role: input.role, text: input.text, sourceUrl: input.sourceUrl, resumeId: input.resumeId });
  await track("JOB_ADDED", userId);
  const match = await runMatch(userId, input.resumeId, job.id);
  return NextResponse.json({ jobId: job.id, matchId: match.id, notice: job.notice }, { status: 201 });
});
