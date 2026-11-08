import { assembleResume, type BuiltResume, type SourceSet } from "@/lib/builder/assemble";
import { TRACK_BY_ID, type TrackId } from "@/lib/builder/tracks";
import type { ProfileItem, ProfileKind } from "@/lib/profiles/types";
import type { ParsedResume } from "@/lib/resume/types";
import { findOwned } from "./access";
import { db } from "./db";
import { HttpError } from "./errors";
import { saveGenerated } from "./resumes";
import { track } from "./usage";

async function sourcesFor(userId: string, baseResumeId: string | null): Promise<SourceSet> {
  const [profiles, base] = await Promise.all([
    db.profileSource.findMany({ where: { userId } }),
    baseResumeId ? findOwned(db.resume, userId, baseResumeId, "resume") : null,
  ]);
  return {
    resume: base ? (base.parsed as unknown as ParsedResume) : null,
    items: profiles.flatMap((p) => (p.items as unknown as ProfileItem[]).map((item) => ({ kind: p.kind as ProfileKind, item }))),
  };
}

export async function buildFor(userId: string, trackId: TrackId, baseResumeId: string | null): Promise<BuiltResume> {
  const t = TRACK_BY_ID.get(trackId)!;
  const built = assembleResume(t, await sourcesFor(userId, baseResumeId));
  await db.user.update({ where: { id: userId }, data: { targetTrack: trackId } });
  return built;
}

function toParsed(built: BuiltResume): ParsedResume {
  return {
    contact: built.contact,
    sections: built.sections.map((s) => ({ kind: s.kind, heading: s.heading, lines: s.lines.map((l) => ({ text: l.text, bullet: l.bullet })) })),
    unknownHeadings: [],
  };
}

export async function saveBuilt(userId: string, trackId: TrackId, baseResumeId: string | null, label: string) {
  const built = await buildFor(userId, trackId, baseResumeId);
  if (built.sections.length === 0) throw new HttpError(422, "There's nothing to put on this resume yet. Upload a resume or connect a profile first.");
  const saved = await saveGenerated(userId, label, toParsed(built), "BUILDER", trackId);
  await track("RESUME_BUILT", userId);
  return saved;
}
