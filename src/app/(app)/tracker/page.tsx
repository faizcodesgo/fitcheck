import type { Metadata } from "next";
import { isoDay } from "@/client/format";
import type { TrackedJob } from "@/components/tracker/tracker-card";
import { TrackerBoard } from "@/components/tracker/tracker-board";
import { listJobs } from "@/server/jobs";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Tracker" };

export default async function TrackerPage() {
  const user = await requireUser();
  const jobs = await listJobs(user.id);
  const tracked: TrackedJob[] = jobs.map((j) => {
    // The card shows the match for the resume this application uses, else the best one.
    const own = j.matches.find((m) => m.resumeId === j.resumeId);
    const best = j.matches.reduce<(typeof j.matches)[number] | null>((a, m) => (!a || m.score > a.score ? m : a), null);
    const m = own ?? best;
    return { id: j.id, company: j.company, role: j.role, status: j.status, appliedAt: j.appliedAt ? isoDay(j.appliedAt) : null, score: m?.score ?? null, matchId: m?.id ?? null };
  });
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Applications</p>
          <h1 className="h1">Tracker</h1>
        </div>
        <p className="muted small head-note">Drag a card to change its status, or use the menu on the card. On a phone, drag by the dotted handle.</p>
      </div>
      <TrackerBoard initial={tracked} />
    </>
  );
}
