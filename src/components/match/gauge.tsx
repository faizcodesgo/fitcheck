"use client";

import { useEffect, useRef, type ReactElement } from "react";
import { cx } from "@/client/cx";
import { clamp, Spring, SPRINGS } from "@/client/spring";
import type { ScorePart } from "@/lib/match/score";

const CX = 120;
const CY = 120;
const R = 100;
const ARC = `M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`;
const L = Math.PI * R;

const angleOf = (v: number) => -90 + clamp(v, -3, 103) * 1.8;

function Ticks() {
  const ticks: ReactElement[] = [];
  for (let v = 0; v <= 100; v += 2) {
    const th = Math.PI - (v / 100) * Math.PI;
    const major = v % 10 === 0;
    const r2 = major ? 120 : 115;
    ticks.push(
      <line key={v} className={major ? "tick major" : "tick"} x1={CX + 110 * Math.cos(th)} y1={CY - 110 * Math.sin(th)} x2={CX + r2 * Math.cos(th)} y2={CY - r2 * Math.sin(th)} />,
    );
    if (v % 25 === 0)
      ticks.push(
        <text key={`l${v}`} className="tick-l" x={CX + 130 * Math.cos(th)} y={CY + 3 - 130 * Math.sin(th)}>
          {v}
        </text>,
      );
  }
  return <g>{ticks}</g>;
}

interface Props {
  score: number;
  parts: ScorePart[];
  /** Score if the student adds the skills they marked "I have used this". Drawn as a dashed pencil needle. */
  projected: number | null;
  focus: number | null;
}

/** Fit gauge: the four parts laid end to end along the arc, and a needle that settles with one overshoot. */
export function Gauge({ score, parts, projected, focus }: Props) {
  const needleRef = useRef<SVGGElement>(null);
  const ghostRef = useRef<SVGGElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const needleSpring = useRef<Spring | null>(null);
  const ghostSpring = useRef<Spring | null>(null);

  useEffect(() => {
    const needle = needleRef.current;
    const num = numRef.current;
    if (!needle || !num) return;
    if (!needleSpring.current)
      needleSpring.current = new Spring(0, SPRINGS.needle, ([v = 0]) => {
        needle.setAttribute("transform", `rotate(${angleOf(v)} ${CX} ${CY})`);
        num.textContent = String(Math.round(clamp(v, 0, 100)));
      });
    const s = needleSpring.current;
    s.to(score);
  }, [score]);

  useEffect(() => {
    const ghost = ghostRef.current;
    if (!ghost) return;
    if (!ghostSpring.current)
      ghostSpring.current = new Spring(score, SPRINGS.snap, ([v = 0]) => {
        ghost.setAttribute("transform", `rotate(${angleOf(v)} ${CX} ${CY})`);
      });
    const s = ghostSpring.current;
    const target = projected ?? score;
    ghost.style.opacity = projected !== null && projected !== score ? "1" : "0";
    s.to(target, { velocity: [(target - (s.value[0] ?? 0)) * 3] });
  }, [projected, score]);

  const lengths = parts.map((p) => ((p.pct * p.weight) / 100) * L);
  const segs = parts.map((p, i) => {
    const start = lengths.slice(0, i).reduce((a, b) => a + b, 0);
    const len = lengths[i]!;
    return <path key={p.key} className={cx("g-seg", `s${i}`, focus === i && "is-focus")} d={ARC} strokeDasharray={`${Math.max(len - 1.5, 0)} ${L * 2}`} strokeDashoffset={-start} />;
  });

  return (
    <div>
      <svg className={cx("gauge", focus !== null && "has-focus")} viewBox="-14 -12 268 144" role="img" aria-label={`Fit score ${score} out of 100`}>
        <Ticks />
        <path className="g-track" d={ARC} />
        <g>{segs}</g>
        <g ref={ghostRef} className="ghost-needle" style={{ opacity: 0 }} transform={`rotate(${angleOf(score)} ${CX} ${CY})`}>
          <line x1={CX} y1={CY} x2={CX} y2={CY - 92} />
        </g>
        <g ref={needleRef} className="needle" transform={`rotate(${angleOf(0)} ${CX} ${CY})`}>
          <line x1={CX} y1={CY} x2={CX} y2={CY - 86} />
          <circle cx={CX} cy={CY} r="6" />
        </g>
      </svg>
      <div className="gauge-read" aria-hidden="true">
        <span ref={numRef} className="score-num mono">
          0
        </span>
        <span className="score-of mono">/100</span>
      </div>
    </div>
  );
}
