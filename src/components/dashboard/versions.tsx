import Link from "next/link";
import { shortDate } from "@/client/format";
import { atsSummary } from "@/components/ui/ats-list";
import type { AtsReport } from "@/lib/resume/types";

export interface VersionView {
  id: string;
  label: string;
  origin: "UPLOAD" | "BUILDER" | "REVISION";
  createdAt: Date;
  ats: AtsReport;
  matchCount: number;
  best: number | null;
}

const ORIGIN: Record<VersionView["origin"], string> = { UPLOAD: "Uploaded", BUILDER: "Built here", REVISION: "Rewrites accepted" };

export function Versions({ versions }: { versions: VersionView[] }) {
  return (
    <ul className="versions">
      {versions.map((v, i) => {
        const fails = v.ats.checks.filter((c) => c.status === "fail").length;
        return (
          <li key={v.id}>
            <Link className="version paper" href={`/resumes/${v.id}`}>
              <div className="v-top">
                <span className="v-name">{v.label}</span>
                {i === 0 && <span className="pill">Latest</span>}
              </div>
              <p className="v-meta">
                {ORIGIN[v.origin]} {shortDate(v.createdAt)} · <span className={fails ? "mono pen-text" : "mono"}>{atsSummary(v.ats)}</span>
              </p>
              <div className="v-foot">
                <span>
                  Used in <span className="mono">{v.matchCount}</span> {v.matchCount === 1 ? "match" : "matches"}
                </span>
                {v.best !== null && (
                  <span className="v-best">
                    Best <span className="mono">{v.best}</span>
                  </span>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
