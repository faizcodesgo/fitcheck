import type { Metadata } from "next";
import Link from "next/link";
import { BulletsView } from "@/components/bullets/bullets-view";
import { listSuggestions } from "@/server/bullets";
import { getMatch } from "@/server/match";
import { ownedOr404 } from "../../../owned";
import { requireUser } from "../../../require-user";

export const metadata: Metadata = { title: "Bullet improver" };

export default async function BulletsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const match = await ownedOr404(() => getMatch(user.id, id));
  const suggestions = await listSuggestions(user.id, match.id);

  return (
    <>
      <Link className="back" href={`/match/${match.id}`}>
        ← Back to the report
      </Link>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {match.resume.label} → {match.job.company}
          </p>
          <h1 className="h1">Bullet improver</h1>
        </div>
      </div>
      <BulletsView
        matchId={match.id}
        resumeLabel={match.resume.label}
        initial={suggestions.map((s) => ({ id: s.id, original: s.original, rewrite: s.rewrite, why: s.why, status: s.status, finalText: s.finalText }))}
      />
    </>
  );
}
