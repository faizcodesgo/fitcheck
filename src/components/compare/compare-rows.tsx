"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { cx } from "@/client/cx";
import type { FlipGroup } from "@/client/flip";
import { clamp, prefersReducedMotion, Spring, SPRINGS } from "@/client/spring";
import { CircleMark } from "@/components/ui/states";
import type { CompareRow } from "@/server/compare";

function Bar({ value, delay }: { value: number; delay: number }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const s = new Spring(0, SPRINGS.snap, ([x = 0]) => {
      bar.style.transform = `scaleX(${clamp(x, 0, 1.02)})`;
    });
    const t = setTimeout(() => s.to(value / 100), prefersReducedMotion() ? 0 : delay);
    return () => {
      clearTimeout(t);
      s.stop();
    };
  }, [value, delay]);
  return (
    <div className="cmp-track" role="img" aria-label={`Fit ${value} of 100`}>
      <i ref={ref} />
    </div>
  );
}

export function CompareRows({ rows, flip }: { rows: CompareRow[]; flip: FlipGroup }) {
  const best = Math.max(...rows.map((r) => r.score));
  return (
    <ol className="cmp is-drawn">
      {rows.map((r, i) => {
        const isBest = r.score === best;
        return (
          <li key={r.id} ref={flip.ref(r.id)} className={cx(isBest && "best")}>
            <div className="cmp-name">
              <Link href={`/match/${r.matchId}`}>{r.name}</Link>
              <span className="sub">{r.sub}</span>
            </div>
            <div className="cmp-bar">
              <Bar value={r.score} delay={i * 60} />
              <span className="cmp-val">
                {r.score}
                {isBest && <CircleMark delay={0.5} />}
                {isBest && <span className="sr-only"> (best)</span>}
              </span>
            </div>
            <div className="cmp-gap">{r.missingMust.length ? <>Missing: <b>{r.missingMust.slice(0, 4).join(", ")}</b>{r.missingMust.length > 4 && ` +${r.missingMust.length - 4}`}</> : "No must-haves missing"}</div>
          </li>
        );
      })}
    </ol>
  );
}
