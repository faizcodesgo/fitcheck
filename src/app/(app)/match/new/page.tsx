import type { Metadata } from "next";
import { NewMatchForm } from "@/components/match/new-match-form";
import { listResumes } from "@/server/resumes";
import { requireUser } from "../../require-user";

export const metadata: Metadata = { title: "New match" };

export default async function NewMatchPage({ searchParams }: { searchParams: Promise<{ resume?: string | string[] }> }) {
  const user = await requireUser();
  const [resumes, sp] = await Promise.all([listResumes(user.id), searchParams]);
  const wanted = typeof sp.resume === "string" ? sp.resume : null;
  const preselect = resumes.some((r) => r.id === wanted) ? wanted : null;
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">New match</p>
          <h1 className="h1">Resume + job description</h1>
        </div>
      </div>
      <NewMatchForm preselect={preselect} initialResumes={resumes.map((r) => ({ id: r.id, label: r.label, createdAt: r.createdAt.toISOString() }))} />
    </>
  );
}
