"use client";

import { useState } from "react";
import { cx, vars } from "@/client/cx";
import type { SemanticPair } from "@/lib/match/report";
import { SIMILARITY } from "@/lib/match/score";

/** The bars cover 0.60 to 1.00: real similarities cluster high, so a 0..1 bar would hide the differences. */
const LO = 0.6;
const span = (v: number) => Math.min(1, Math.max(0, (v - LO) / (1 - LO)));
const KIND = { must: "must-have", nice: "nice-to-have", responsibility: "responsibility" } as const;
const SHOW = 8;

export function SemanticList({ pairs, method }: { pairs: SemanticPair[]; method: "embeddings" | "word-overlap" }) {
  const [all, setAll] = useState(false);
  if (pairs.length === 0) return <p className="muted small">Every skill the JD names is listed in your resume, so nothing needed matching by meaning.</p>;
  const shown = all ? pairs : pairs.slice(0, SHOW);
  return (
    <>
      <p className="muted small">
        {method === "embeddings"
          ? "Similarity is cosine similarity between sentence embeddings. Your words don't need to be the JD's words."
          : "Embeddings were unavailable, so this compares shared words instead. It catches the same words, never paraphrases."}{" "}
        A skill counts at <span className="mono">{SIMILARITY.skillMatch}</span> or above, and only when the line also uses a related term.
      </p>
      <div className="sem-scale" aria-hidden="true">
        <span>{LO.toFixed(2)}</span>
        <span className="pen-text">threshold {SIMILARITY.skillMatch}</span>
        <span>1.00</span>
      </div>
      <ul className="sem">
        {shown.map((p, i) => (
          <li key={`${p.requirement}-${i}`} className={cx(!p.matched && "below")}>
            <div className="sem-pair">
              <span className="jd">
                JD: {p.requirement}
                <span className="kind">{KIND[p.kind]}</span>
              </span>
              <span className="rs">{p.evidence}</span>
            </div>
            <div className="sem-val">
              {p.similarity.toFixed(2)}
              <small>{p.matched ? "counted" : "not counted"}</small>
            </div>
            <div
              className="sem-bar"
              role="img"
              aria-label={`Similarity ${p.similarity.toFixed(2)}, threshold ${SIMILARITY.skillMatch}`}
              style={vars({ "--v": span(p.similarity), "--th": span(SIMILARITY.skillMatch) })}
            >
              <i />
            </div>
            {p.note && <p className="sem-note pen-note">{p.note}</p>}
          </li>
        ))}
      </ul>
      {pairs.length > SHOW && (
        <button className="link small" type="button" style={{ marginTop: 12 }} onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? "Show fewer" : `Show all ${pairs.length}`}
        </button>
      )}
    </>
  );
}
