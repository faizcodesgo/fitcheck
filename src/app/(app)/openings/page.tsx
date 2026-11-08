import type { Metadata } from "next";
import { OpeningsView } from "@/components/openings/openings-view";
import { isTrackId } from "@/lib/builder/tracks";
import { listJobs } from "@/server/jobs";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Openings" };

export default async function OpeningsPage() {
  const user = await requireUser();
  const jobs = await listJobs(user.id);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Openings</p>
          <h1 className="h1">Open roles that fit your track</h1>
        </div>
      </div>
      <OpeningsView initialTrack={isTrackId(user.targetTrack) ? user.targetTrack : "product"} savedUrls={jobs.map((j) => j.sourceUrl).filter((u): u is string => Boolean(u))} />
    </>
  );
}
