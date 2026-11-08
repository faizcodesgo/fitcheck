"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "@/client/api";
import { atsSummary, AtsList } from "@/components/ui/ats-list";
import { useToast } from "@/components/ui/toast";
import { projectedInputs, type MatchReport } from "@/lib/match/report";
import { scoreParts, totalScore } from "@/lib/match/score";
import type { AtsReport } from "@/lib/resume/types";
import { Breakdown } from "./breakdown";
import { Gauge } from "./gauge";
import { Keywords } from "./keywords";
import { SemanticList } from "./semantic-list";
import { SkillBoard, trayOf, type Trays } from "./skill-board";
import type { Tray } from "./missing-chip";

interface Props {
  matchId: string;
  report: MatchReport;
  ats: AtsReport;
}

function moveKey(t: Trays, key: string, to: Tray): Trays {
  const have = t.have.filter((k) => k !== key);
  const learn = t.learn.filter((k) => k !== key);
  if (to === "have") have.push(key);
  if (to === "learn") learn.push(key);
  return { have, learn };
}

/** Verdicts read "Decent fit, 3 must-haves missing": the part after the comma is the pen part. */
function Verdict({ text }: { text: string }) {
  const [head, ...rest] = text.split(", ");
  return (
    <p className="verdict">
      {head}
      {rest.length > 0 && (
        <>
          , <strong>{rest.join(", ")}</strong>
        </>
      )}
      .
    </p>
  );
}

export function ReportView({ matchId, report, ats }: Props) {
  const toast = useToast();
  const [trays, setTrays] = useState<Trays>(report.trays ?? { have: [], learn: [] });
  const [focus, setFocus] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");
  const saved = useRef<Trays>(report.trays ?? { have: [], learn: [] });
  const queue = useRef<Promise<void>>(Promise.resolve());

  const projectedParts = trays.have.length ? scoreParts(projectedInputs(report, trays.have)) : null;
  const projected = projectedParts ? totalScore(projectedParts) : null;

  const persist = (next: Trays) => {
    queue.current = queue.current.then(async () => {
      try {
        const res = await api<{ trays: Trays }>(`/api/matches/${matchId}/trays`, { method: "PUT", json: next });
        saved.current = res.trays;
      } catch (err) {
        setTrays(saved.current);
        toast(`Couldn't save that move: ${errorMessage(err)}`, { type: "error" });
      }
    });
  };

  const onMove = (key: string, to: Tray) => {
    const label = [...report.missingMust, ...report.missingNice].find((s) => s.key === key)?.label ?? key;
    const before = projected ?? report.score;
    const next = moveKey(trays, key, to);
    setTrays(next);
    persist(next);
    const after = next.have.length ? totalScore(scoreParts(projectedInputs(report, next.have))) : report.score;
    if (to === "have") toast(`${label} marked as used. If you add it to your resume: ${before} → ${after}. Back it up with a real bullet.`);
    else if (to === "learn") toast(`${label} saved to your learning list. It doesn't change the score.`, { type: "info" });
    setAnnounce(`${label} moved to ${to === "home" ? "missing" : to === "have" ? "I have used this" : "Plan to learn"}. Projected score ${after}.`);
  };

  const mustLeft = report.missingMust.filter((s) => trayOf(trays, s.key) !== "have").length;

  return (
    <>
      <div className="report-top">
        <div className="card pad gauge-card">
          <Gauge score={report.score} parts={report.parts} projected={projected} focus={focus} />
          <Verdict text={report.verdict} />
          <div className="projection" aria-live="polite">
            <span>
              Resume as written: <b>{report.score}</b>
            </span>
            {projected !== null ? (
              <span className="up">
                If you add the ones you&apos;ve used: <b>{projected}</b>
              </span>
            ) : (
              <span className="muted">Mark skills you&apos;ve actually used to see what adding them would do.</span>
            )}
          </div>
          {report.level.note && <p className="note-box">{report.level.note}</p>}
          <p className="muted small">
            <span className="method">
              Matched with <span className="pill">{report.method === "embeddings" ? "embeddings" : "word overlap (embeddings unavailable)"}</span>
            </span>
          </p>
        </div>

        <div className="card pad">
          <div className="sec-head">
            <h2 className="h3">How the {report.score} is worked out</h2>
            <span className="mono small muted">weights add to 100</span>
          </div>
          <p className="muted small" style={{ marginBottom: 8 }}>
            Hover or focus a row to see its slice of the gauge.
          </p>
          <Breakdown parts={report.parts} score={report.score} projectedSkills={projectedParts?.[0] ?? null} onFocus={setFocus} />
        </div>
      </div>

      <section className="card pad" aria-labelledby="skillsH">
        <div className="sec-head">
          <h2 className="h3" id="skillsH">
            Skills
          </h2>
          <p className="muted small">
            Drag a missing skill to a tray, or press Enter on it. Only say you have it if you&apos;ve actually used it.
            {report.missingMust.length > 0 && ` ${mustLeft} of ${report.missingMust.length} must-haves still missing.`}
          </p>
        </div>
        <SkillBoard
          matched={report.matched}
          mustMatched={report.inputs.mustMatched}
          missingMust={report.missingMust}
          missingNice={report.missingNice}
          trays={trays}
          onMove={onMove}
        />
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </section>

      <div className="report-bottom">
        <section className="card pad" aria-labelledby="semH">
          <div className="sec-head">
            <h2 className="h3" id="semH">
              Matches by meaning
            </h2>
            <span className="mono small muted">{report.semantic.filter((p) => p.matched).length} counted</span>
          </div>
          <SemanticList pairs={report.semantic} method={report.method} />
        </section>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="card pad" aria-labelledby="kwH">
            <div className="sec-head">
              <h2 className="h3" id="kwH">
                Keywords an ATS scans for
              </h2>
              <span className="mono small muted">
                {report.keywords.hit.length} of {report.keywords.hit.length + report.keywords.missed.length} found
              </span>
            </div>
            <Keywords hit={report.keywords.hit} missed={report.keywords.missed} />
          </section>
          <section className="card pad" aria-labelledby="atsH">
            <div className="sec-head">
              <h2 className="h3" id="atsH">
                ATS checks
              </h2>
              <span className="mono small muted">{atsSummary(ats)}</span>
            </div>
            <AtsList ats={ats} />
          </section>
        </div>
      </div>
    </>
  );
}
