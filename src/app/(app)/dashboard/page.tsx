import type { Metadata } from "next";
import Link from "next/link";
import { NextSteps } from "@/components/dashboard/next-steps";
import { RecentMatches, type RecentMatchView } from "@/components/dashboard/recent-matches";
import { UploadRefresh } from "@/components/dashboard/upload-refresh";
import { Versions, type VersionView } from "@/components/dashboard/versions";
import { EmptySheetArt, EmptyState } from "@/components/ui/states";
import { isTrackId, TRACK_BY_ID } from "@/lib/builder/tracks";
import type { MatchReport } from "@/lib/match/report";
import type { AtsReport } from "@/lib/resume/types";
import { recentMatches } from "@/server/match";
import { listProfiles } from "@/server/profiles";
import { listResumes } from "@/server/resumes";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Your resumes" };

export default async function DashboardPage() {
  const user = await requireUser();
  const [resumes, matches, profiles] = await Promise.all([listResumes(user.id), recentMatches(user.id), listProfiles(user.id)]);
  const trackName = isTrackId(user.targetTrack) ? TRACK_BY_ID.get(user.targetTrack)!.name : null;

  const versions: VersionView[] = resumes.map((r) => ({
    id: r.id,
    label: r.label,
    origin: r.origin,
    createdAt: r.createdAt,
    ats: r.ats as unknown as AtsReport,
    matchCount: r._count.matches,
    best: r.matches[0]?.score ?? null,
  }));
  const recent: RecentMatchView[] = matches.map((m) => ({
    id: m.id,
    score: m.score,
    company: m.job.company,
    role: m.job.role,
    resumeLabel: m.resume.label,
    topGaps: (m.report as unknown as MatchReport).missingMust.slice(0, 2).map((s) => s.label),
  }));

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">{user.name}</p>
          <h1 className="h1">Your resumes</h1>
        </div>
        <div className="head-actions">
          <Link className="btn" href="/match/new">
            New match
          </Link>
        </div>
      </div>

      <NextSteps linked={profiles.length} trackName={trackName} />

      {versions.length === 0 ? (
        <EmptyState
          art={<EmptySheetArt />}
          title="Nothing to mark up yet"
          actions={
            <Link className="btn btn-ghost" href="/builder">
              No resume yet? Build one from your profiles
            </Link>
          }
        >
          <p>Upload the resume you&apos;d send today. PDF or DOCX, one page is fine. We split it into Education, Experience, Projects and Skills so you can check we read it right.</p>
          <div style={{ maxWidth: 420, margin: "0 auto", width: "100%" }}>
            <UploadRefresh />
          </div>
        </EmptyState>
      ) : (
        <div className="dash-grid">
          <section aria-labelledby="versionsH">
            <div className="sec-head">
              <h2 className="h3" id="versionsH">
                Versions
              </h2>
              <span className="count mono">{versions.length}</span>
            </div>
            <Versions versions={versions} />
            <div className="card upload-card">
              <p className="h3">Upload another version</p>
              <UploadRefresh small />
            </div>
          </section>
          <section aria-labelledby="recentH">
            <div className="sec-head">
              <h2 className="h3" id="recentH">
                Recent matches
              </h2>
              <Link className="link small" href="/tracker">
                Open tracker
              </Link>
            </div>
            <RecentMatches matches={recent} />
          </section>
        </div>
      )}
    </>
  );
}
