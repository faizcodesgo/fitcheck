import type { AtsReport } from "@/lib/resume/types";
import { AtsIcon } from "./icons";

export function atsSummary(ats: AtsReport): string {
  const n = (s: string) => ats.checks.filter((c) => c.status === s).length;
  return `${n("pass")} pass · ${n("warn")} warn · ${n("fail")} fail`;
}

/** Deterministic ATS checks with the fix text for anything that isn't a pass. */
export function AtsList({ ats }: { ats: AtsReport }) {
  if (ats.checks.length === 0) return <p className="muted small">No checks were run on this version.</p>;
  return (
    <ul className="ats">
      {ats.checks.map((c) => (
        <li key={c.id} className={c.status}>
          <AtsIcon status={c.status} />
          <div>
            <p className="ats-t">{c.title}</p>
            <p className="ats-d">{c.detail}</p>
            {c.fix && (
              <p className="ats-fix">
                <b>Fix:</b> {c.fix}
              </p>
            )}
          </div>
          <span className="ats-st">{c.status}</span>
        </li>
      ))}
    </ul>
  );
}
