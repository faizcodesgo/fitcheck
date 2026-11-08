"use client";

import { useEffect, useRef } from "react";
import { clamp, prefersReducedMotion, Spring, SPRINGS } from "@/client/spring";
import type { ScorePart } from "@/lib/match/score";

interface Props {
  parts: ScorePart[];
  score: number;
  /** The skills part if the student adds what they marked as used; null when nothing is marked. */
  projectedSkills: ScorePart | null;
  onFocus: (i: number | null) => void;
}

const pts = (p: ScorePart) => (p.pct * p.weight).toFixed(1);

/** Each part of the score with its weight and the exact formula the server used, shown verbatim. */
export function Breakdown({ parts, score, projectedSkills, onFocus }: Props) {
  const barsRef = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const springs = parts.map((p, i) => {
      const bar = barsRef.current[i];
      const s = new Spring(0, SPRINGS.snap, ([x = 0]) => {
        if (bar) bar.style.transform = `scaleX(${clamp(x, 0, 1.02)})`;
      });
      timers.push(setTimeout(() => s.to(p.pct), prefersReducedMotion() ? 0 : 120 + i * 70));
      return s;
    });
    return () => {
      timers.forEach(clearTimeout);
      springs.forEach((s) => s.stop());
    };
  }, [parts]);

  return (
    <ol className="breakdown" onPointerLeave={() => onFocus(null)}>
      {parts.map((p, i) => (
        <li
          key={p.key}
          className="bd"
          tabIndex={0}
          aria-label={`${p.name}: ${pts(p)} of ${p.weight} points. ${p.formula}`}
          onPointerEnter={() => onFocus(i)}
          onFocus={() => onFocus(i)}
          onBlur={() => onFocus(null)}
        >
          <span className="bd-name">{p.name}</span>
          <span className="bd-w">× {p.weight}</span>
          <span className="bd-pts">
            {pts(p)}
            <small>/{p.weight}</small>
          </span>
          <span className="bd-bar" aria-hidden="true">
            <i
              ref={(el) => {
                barsRef.current[i] = el;
              }}
            />
          </span>
          <span className="bd-formula">
            {p.formula} = <b>{pts(p)}</b>
          </span>
          {p.key === "skills" && projectedSkills && (
            <span className="bd-proj pen-note">
              If you add the ones you&apos;ve used: {projectedSkills.formula} = {pts(projectedSkills)}
            </span>
          )}
        </li>
      ))}
      <li className="bd-total">
        <span>Fit score (rounded)</span>
        <span className="mono">{score} / 100</span>
      </li>
    </ol>
  );
}
