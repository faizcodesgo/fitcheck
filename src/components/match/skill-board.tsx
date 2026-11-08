"use client";

import { useState } from "react";
import { cx } from "@/client/cx";
import { useFlip } from "@/client/flip";
import { ZoneRegistry } from "@/client/gestures";
import type { SkillResult } from "@/lib/match/report";
import type { SkillRef } from "@/lib/jd/schema";
import { MissingChip, type Tray } from "./missing-chip";

export interface Trays {
  have: string[];
  learn: string[];
}

interface Props {
  matched: SkillResult[];
  mustMatched: number;
  missingMust: SkillRef[];
  missingNice: SkillRef[];
  trays: Trays;
  onMove: (key: string, to: Tray) => void;
}

const NEXT: Record<Tray, Tray> = { home: "have", have: "learn", learn: "home" };

export function trayOf(trays: Trays, key: string): Tray {
  return trays.have.includes(key) ? "have" : trays.learn.includes(key) ? "learn" : "home";
}

/** Matched skills in ink; missing ones in pen, draggable into "I have used this" or "Plan to learn". */
export function SkillBoard({ matched, mustMatched, missingMust, missingNice, trays, onMove }: Props) {
  const [zones] = useState(() => new ZoneRegistry());
  const flip = useFlip(trays);

  const kindOf = new Map<string, "must" | "nice">([...missingMust.map((s) => [s.key, "must"] as const), ...missingNice.map((s) => [s.key, "nice"] as const)]);
  const all = [...missingMust, ...missingNice];
  const byKey = new Map(all.map((s) => [s.key, s]));

  const chip = (s: SkillRef, tray: Tray) => (
    <MissingChip
      key={s.key}
      skillKey={s.key}
      label={s.label}
      kind={kindOf.get(s.key) ?? "must"}
      tray={tray}
      flip={flip}
      zones={zones.list}
      onDrop={(to, velocity) => {
        if (to === tray) return false;
        flip.snapshot({ velocity });
        onMove(s.key, to);
        return true;
      }}
      onCycle={() => {
        flip.snapshot({ focus: s.key });
        onMove(s.key, NEXT[tray]);
      }}
    />
  );

  const listed = matched.map((m, i) => ({ ...m, nice: i >= mustMatched }));
  const homeMust = missingMust.filter((s) => trayOf(trays, s.key) === "home");
  const homeNice = missingNice.filter((s) => trayOf(trays, s.key) === "home");
  const inTray = (t: "have" | "learn") => trays[t].map((k) => byKey.get(k)).filter((s): s is SkillRef => Boolean(s));

  return (
    <div className="skills-grid">
      <div>
        <h3 className="label-h">
          Matched <span className="mono">{matched.length}</span>
        </h3>
        {listed.length === 0 ? (
          <p className="muted small">None of the JD&apos;s skills appear in this resume yet.</p>
        ) : (
          <ul className="chips" aria-label="Matched skills">
            {listed.map((m) => (
              <li key={m.key} className={cx("chip solid", m.nice && "ghosty")}>
                {m.label}
                {m.via === "meaning" && <span className="via">by meaning</span>}
                {m.nice && <span className="via">nice</span>}
              </li>
            ))}
          </ul>
        )}
        {listed.some((m) => m.via === "meaning") && (
          <ul className="meaning-list" aria-label="Skills matched by meaning">
            {listed
              .filter((m) => m.via === "meaning")
              .map((m) => (
                <li key={m.key}>
                  <strong>{m.label}</strong> <span className="mono small">{m.similarity?.toFixed(2)}</span>
                  {m.term && <span className="pen-note inline">confirmed by &quot;{m.term}&quot;</span>}
                  <span className="ev">{m.evidence}</span>
                </li>
              ))}
          </ul>
        )}
      </div>

      <div ref={zones.ref("home")}>
        <h3 className="label-h pen-text">Missing must-haves</h3>
        {missingMust.length === 0 ? (
          <p className="small">Every must-have is covered.</p>
        ) : (
          <ul className="chips drag-home" aria-label="Missing must-have skills">
            {homeMust.map((s) => chip(s, "home"))}
          </ul>
        )}
        <h3 className="label-h mt">Missing nice-to-haves</h3>
        {missingNice.length === 0 ? (
          <p className="small muted">None missing.</p>
        ) : (
          <ul className="chips drag-home" aria-label="Missing nice-to-have skills">
            {homeNice.map((s) => chip(s, "home"))}
          </ul>
        )}
      </div>

      <div className="trays">
        <div ref={zones.ref("have")} className="tray have">
          <p className="tray-h">
            I have used this <span className="muted">· counts in the projection</span>
          </p>
          <ul className="chips tray-list" aria-label="Skills you have used">
            {inTray("have").map((s) => chip(s, "have"))}
          </ul>
          {trays.have.length === 0 && <p className="tray-empty">Drop here</p>}
        </div>
        <div ref={zones.ref("learn")} className="tray learn">
          <p className="tray-h">
            Plan to learn <span className="muted">· doesn&apos;t change the score</span>
          </p>
          <ul className="chips tray-list" aria-label="Skills you plan to learn">
            {inTray("learn").map((s) => chip(s, "learn"))}
          </ul>
          {trays.learn.length === 0 && <p className="tray-empty">Drop here</p>}
        </div>
      </div>
    </div>
  );
}
