import type { Metadata } from "next";
import { ReportActions } from "@/components/match/report-actions";
import { ReportView } from "@/components/match/report-view";
import type { MatchReport } from "@/lib/match/report";
import type { AtsReport } from "@/lib/resume/types";
import { getMatch } from "@/server/match";
import { ownedOr404 } from "../../owned";
import { requireUser } from "../../require-user";

export const metadata: Metadata = { title: "Match report" };

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const match = await ownedOr404(() => getMatch(user.id, id));
  const report = match.report as unknown as MatchReport;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {match.resume.label} → {match.job.company}
          </p>
          <h1 className="h1">{match.job.role}</h1>
          {match.job.extractor === "rules" && <p className="muted small head-sub">Skills in this JD were read with the built-in rules, not the AI reader, so the lists may be shorter.</p>}
        </div>
        <ReportActions matchId={match.id} resumeId={match.resume.id} jobId={match.job.id} status={match.job.status} sourceUrl={match.job.sourceUrl} />
      </div>
      <ReportView key={match.updatedAt.toISOString()} matchId={match.id} report={report} ats={match.resume.ats as unknown as AtsReport} />
    </>
  );
}
