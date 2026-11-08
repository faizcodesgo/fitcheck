import type { Metadata } from "next";
import Link from "next/link";
import { longDate } from "@/client/format";
import { ParsedView } from "@/components/resume/parsed-view";
import { ResumeActions } from "@/components/resume/resume-actions";
import { atsSummary, AtsList } from "@/components/ui/ats-list";
import type { AtsReport, ParsedResume } from "@/lib/resume/types";
import { getResume } from "@/server/resumes";
import { ownedOr404 } from "../../owned";
import { requireUser } from "../../require-user";

export const metadata: Metadata = { title: "Resume version" };

const ORIGIN = { UPLOAD: "Uploaded", BUILDER: "Built in FitCheck", REVISION: "Saved from accepted rewrites" } as const;

export default async function ResumePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const resume = await ownedOr404(() => getResume(user.id, id));
  const parsed = resume.parsed as unknown as ParsedResume;
  const ats = resume.ats as unknown as AtsReport;

  return (
    <>
      <Link className="back" href="/dashboard">
        ← All versions
      </Link>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {ORIGIN[resume.origin]} {longDate(resume.createdAt)}
            {resume.fileName ? ` · ${resume.fileName}` : ""}
          </p>
          <h1 className="h1">{resume.label}</h1>
          <p className="muted small head-sub">This is how FitCheck read your resume. If a section landed in the wrong place, rename its heading in your file to a standard one and upload again.</p>
        </div>
        <div className="head-actions">
          <Link className="btn" href={`/match/new?resume=${resume.id}`}>
            Match against a JD
          </Link>
        </div>
      </div>
      <div className="resume-grid">
        <section className="card pad" aria-labelledby="readH">
          <div className="sec-head">
            <h2 className="h3" id="readH">
              What we read, by section
            </h2>
            <span className="pill">Check this</span>
          </div>
          <ParsedView parsed={parsed} />
        </section>
        <div style={{ display: "grid", gap: 16 }}>
          <section className="card pad" aria-labelledby="atsH">
            <div className="sec-head">
              <h2 className="h3" id="atsH">
                ATS checks
              </h2>
              <span className="mono small muted">{atsSummary(ats)}</span>
            </div>
            <AtsList ats={ats} />
          </section>
          <ResumeActions id={resume.id} label={resume.label} />
        </div>
      </div>
    </>
  );
}
