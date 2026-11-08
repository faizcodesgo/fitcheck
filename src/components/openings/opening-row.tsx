"use client";

import { cx } from "@/client/cx";
import { ago, shortDate } from "@/client/format";
import { Button } from "@/components/ui/button";
import type { ScoredOpening } from "@/server/openings";

interface Props {
  o: ScoredOpening;
  now: number;
  saved: boolean;
  saving: boolean;
  onSave: () => void;
}

const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

export function OpeningRow({ o, now, saved, saving, onSave }: Props) {
  const fitLabel = o.fit === null ? "Fit unknown: the posting names no skills we know" : `Quick fit ${o.fit} percent`;
  return (
    <>
      <div>
        <p className="op-co">{o.company}</p>
        <p className="op-role">{o.role}</p>
      </div>
      <div className="op-meta">
        <span>{o.location}</span>
        <span>{o.postedAt ? `${o.dateKind === "posted" ? "Posted" : "Updated"} ${shortDate(o.postedAt)}` : "Date not given"}</span>
      </div>
      <div className="op-src">
        <span className="mono">{host(o.url)}</span>
        <span className="verified">
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 6.5l2.5 2.5L10 3" />
          </svg>
          Checked {now ? ago(o.checkedAt, now) : shortDate(o.checkedAt)}
        </span>
      </div>
      <div className={cx("op-fit", o.fit === null ? "unknown" : o.fit < 50 && "low")} title={o.fit === null ? "The posting names no skills we know" : undefined} aria-label={fitLabel} role="img">
        {o.fit === null ? "—" : o.fit}
        <small>quick fit</small>
      </div>
      <div className="op-act">
        <Button variant="ghost" size="sm" pending={saving} disabled={saved} onClick={onSave}>
          {saved ? "In tracker" : "Save to tracker"}
        </Button>
        <a className="btn btn-sm" href={o.url} target="_blank" rel="noopener noreferrer">
          Open posting<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
    </>
  );
}
