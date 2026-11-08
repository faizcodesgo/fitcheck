"use client";

import { useEffect, useRef } from "react";
import { vars } from "@/client/cx";
import { Spring, SPRINGS } from "@/client/spring";
import { CircleMark, UnderMark } from "@/components/ui/states";

/** A demo resume marked up in pen. Tilts toward the cursor on a spring. Everything on it is demo data. */
export function DemoSheet() {
  const figRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fig = figRef.current;
    const sheet = sheetRef.current;
    if (!fig || !sheet) return;
    const tilt = new Spring([0, 0], SPRINGS.tilt, ([rx = 0, ry = 0]) => {
      sheet.style.transform = rx || ry ? `rotateX(${rx}deg) rotateY(${ry}deg)` : "";
    });
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = fig.getBoundingClientRect();
      tilt.to([-((e.clientY - r.top) / r.height - 0.5) * 5, ((e.clientX - r.left) / r.width - 0.5) * 6]);
    };
    const leave = () => tilt.to([0, 0]);
    fig.addEventListener("pointermove", move);
    fig.addEventListener("pointerleave", leave);
    return () => {
      tilt.stop();
      fig.removeEventListener("pointermove", move);
      fig.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <figure ref={figRef} className="hero-paper is-drawn" aria-label="Example: a demo resume marked up against a demo job description">
      <div ref={sheetRef} className="paper sheet">
        <div className="sheet-head">
          <div>
            <p className="sheet-name">
              Ananya Rao <span className="demo-tag">demo</span>
            </p>
            <p className="sheet-sub">B.Tech CSE, Demo Institute of Technology · 2027</p>
          </div>
          <div className="stamp" aria-hidden="true">
            <span className="mono">68</span>
            <small>fit</small>
            <svg viewBox="0 0 100 100" className="ink-draw" style={vars({ "--d": "1s" })}>
              <path pathLength="1" d="M50 6c26 0 44 18 44 43S75 94 49 94 6 76 6 50 25 5 52 7" />
            </svg>
          </div>
        </div>
        <div className="sheet-body">
          <p className="sheet-h">
            My Work <span className="pen-note inline">rename: Experience</span>
          </p>
          <ul className="sheet-list">
            <li>
              <span className="mk-circle">
                Node.js
                <CircleMark delay={0.4} />
              </span>{" "}
              backend for the fest registration portal
            </li>
            <li>
              <span className="mk-under">
                Built backend endpoints
                <UnderMark delay={0.65} />
              </span>{" "}
              used by 3 teammates
            </li>
            <li>
              Made the database faster{" "}
              <span className="mk-caret" aria-hidden="true">
                ^
              </span>
              <span className="pen-note inline">by how much?</span>
            </li>
          </ul>
          <p className="sheet-h">Skills</p>
          <p className="sheet-skills">
            <span className="mk-circle">
              PostgreSQL
              <CircleMark delay={0.9} />
            </span>
            , Git, TypeScript, React{" "}
            <span className="mk-caret" aria-hidden="true">
              ^
            </span>
            <span className="pen-note inline">Docker? (must‑have)</span>
          </p>
        </div>
        <aside className="sheet-margin" aria-hidden="true">
          <p className="pen-note n1">
            = &quot;REST APIs&quot; in the JD
            <br />
            <span className="mono">0.86 similar</span>
          </p>
        </aside>
      </div>
      <figcaption className="cap">Demo resume, not a real student. Circled: matched. Caret: missing. Notes say why.</figcaption>
    </figure>
  );
}
