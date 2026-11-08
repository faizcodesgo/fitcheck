import Link from "next/link";
import { vars } from "@/client/cx";

export interface RecentMatchView {
  id: string;
  score: number;
  company: string;
  role: string;
  resumeLabel: string;
  topGaps: string[];
}

export function RecentMatches({ matches }: { matches: RecentMatchView[] }) {
  if (matches.length === 0)
    return (
      <div className="card pad">
        <p className="h3">No matches yet</p>
        <p className="muted small" style={{ marginTop: 4 }}>
          Paste a job description to see your fit score, worked out in four parts.
        </p>
        <div className="row-gap">
          <Link className="btn" href="/match/new">
            New match
          </Link>
        </div>
      </div>
    );
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">Your most recent matches between a resume version and a job description</caption>
        <thead>
          <tr>
            <th scope="col">Company · role</th>
            <th scope="col">Resume</th>
            <th scope="col" className="num">
              Fit
            </th>
            <th scope="col">Top gap</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((m) => (
            <tr key={m.id}>
              <td>
                <Link className="row-link" href={`/match/${m.id}`}>
                  {m.company}
                </Link>
                <br />
                <span className="sub">{m.role}</span>
              </td>
              <td>{m.resumeLabel}</td>
              <td className="num">
                <span className="score-cell">
                  <span className="mono">{m.score}</span>
                  <span className="mini-bar" aria-hidden="true">
                    <i style={vars({ "--w": `${m.score}%` })} />
                  </span>
                </span>
              </td>
              <td>{m.topGaps.length ? <span className="gap">{m.topGaps.join(", ")}</span> : <span className="none">None</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
