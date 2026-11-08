import type { Metadata } from "next";
import { CompareView } from "@/components/compare/compare-view";
import { listJobs } from "@/server/jobs";
import { listResumes } from "@/server/resumes";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Compare" };

export default async function ComparePage() {
  const user = await requireUser();
  const [resumes, jobs] = await Promise.all([listResumes(user.id), listJobs(user.id)]);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Compare</p>
          <h1 className="h1">Which version, for which job?</h1>
        </div>
      </div>
      <CompareView resumes={resumes.map((r) => ({ id: r.id, label: r.label }))} jobs={jobs.map((j) => ({ id: j.id, company: j.company, role: j.role }))} />
    </>
  );
}
