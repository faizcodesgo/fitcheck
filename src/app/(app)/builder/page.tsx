import type { Metadata } from "next";
import { BuilderView } from "@/components/builder/builder-view";
import { isTrackId } from "@/lib/builder/tracks";
import { listProfiles } from "@/server/profiles";
import { listResumes } from "@/server/resumes";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Resume builder" };

export default async function BuilderPage() {
  const user = await requireUser();
  const [resumes, profiles] = await Promise.all([listResumes(user.id), listProfiles(user.id)]);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Resume builder</p>
          <h1 className="h1">Which kind of company are you aiming for?</h1>
          <p className="muted small head-sub">Each track reads resumes differently. Pick one and the sections reorder to fit it, with a note on why.</p>
        </div>
      </div>
      <BuilderView
        resumes={resumes.map((r) => ({ id: r.id, label: r.label }))}
        linked={profiles.map((p) => p.kind)}
        initialTrack={isTrackId(user.targetTrack) ? user.targetTrack : "product"}
      />
    </>
  );
}
