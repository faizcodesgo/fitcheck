"use client";

import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { cx } from "@/client/cx";
import { attachFlick } from "@/client/gestures";
import { clamp, Spring, SPRINGS } from "@/client/spring";
import { Button } from "@/components/ui/button";

export type Decision = "PENDING" | "ACCEPTED" | "REJECTED";

export interface SuggestionView {
  id: string;
  original: string;
  rewrite: string;
  why: string;
  status: Decision;
  finalText: string | null;
}

/** Same pattern as PLACEHOLDER in lib/bullets/fabrication, kept here so the skills dictionary stays server-side. */
const BLANK = /(\[[^\]\n]{1,40}\])/;

function tokens(rewrite: string): { text: string; blank: boolean }[] {
  return rewrite
    .split(BLANK)
    .filter(Boolean)
    .map((t) => ({ text: t, blank: BLANK.test(t) }));
}

interface Props {
  index: number;
  s: SuggestionView;
  busy: boolean;
  /** Returns false when the decision was refused (e.g. blanks not filled). */
  onDecide: (decision: Decision, values: string[]) => Promise<boolean>;
  onBlanksMissing: (n: number) => void;
}

export function BulletCard({ index, s, busy, onDecide, onBlanksMissing }: Props) {
  const cardRef = useRef<HTMLElement>(null);
  const underRef = useRef<HTMLDivElement>(null);
  const springRef = useRef<Spring | null>(null);
  const parts = tokens(s.rewrite);
  const blanks = parts.filter((p) => p.blank).length;
  const [values, setValues] = useState<string[]>(() => Array.from({ length: blanks }, () => ""));
  const [invalid, setInvalid] = useState(false);
  const open = s.status === "PENDING";

  const decide = async (d: Decision): Promise<boolean> => {
    if (busy) return false;
    if (d === "ACCEPTED" && values.some((v) => !v.trim())) {
      setInvalid(true);
      onBlanksMissing(values.filter((v) => !v.trim()).length);
      cardRef.current?.querySelector<HTMLInputElement>("input.ph:not(.filled)")?.focus();
      springRef.current?.to(0, { velocity: [-900] });
      return false;
    }
    return onDecide(d, values.map((v) => v.trim()));
  };

  const swipe = useEffectEvent(async (dx: number, vx: number) => {
    const s0 = springRef.current;
    if (!s0) return;
    if (!open) return void s0.to(0);
    if (Math.abs(dx) > 110 || Math.abs(vx) > 800) await decide(dx > 0 ? "ACCEPTED" : "REJECTED");
    s0.to(0, { velocity: [vx * 0.4] });
  });
  const canDrag = useEffectEvent(() => open && !busy);

  useEffect(() => {
    const card = cardRef.current;
    const under = underRef.current;
    if (!card || !under) return;
    const spring = new Spring(0, SPRINGS.toss, ([x = 0]) => {
      card.style.transform = x ? `translateX(${x}px) rotate(${x / 90}deg)` : "";
      under.style.setProperty("--l", String(clamp(x / 110, 0, 1)));
      under.style.setProperty("--r", String(clamp(-x / 110, 0, 1)));
    });
    springRef.current = spring;
    const off = attachFlick(card, {
      onMove: (dx) => {
        if (canDrag()) spring.jump(dx * (Math.abs(dx) > 140 ? 0.6 : 1));
      },
      onRelease: (dx, vx) => void swipe(dx, vx),
    });
    return () => {
      off();
      spring.stop();
    };
  }, []);

  const nudge = (dir: number) => springRef.current?.jump(dir * 40).to(0);

  const blankAt = parts.map((_, i) => parts.slice(0, i).filter((p) => p.blank).length);
  return (
    <li className="b-item">
      <div ref={underRef} className="b-under" aria-hidden="true">
        <span className="l">Accept</span>
        <span className="r">Keep original</span>
      </div>
      <article ref={cardRef} className={cx("card b-card", s.status === "ACCEPTED" && "accepted", s.status === "REJECTED" && "rejected")} aria-labelledby={`bh-${s.id}`}>
        <div className="b-head">
          <p className="eyebrow" id={`bh-${s.id}`}>
            Bullet {index + 1}
          </p>
          {open ? blanks > 0 && <span className="mono small pen-text">{blanks} to fill</span> : <span className="b-stamp">{s.status === "ACCEPTED" ? "Accepted" : "Kept original"}</span>}
        </div>
        <div className="b-cols">
          <div className="b-col b-orig">
            <p className="label-h">You wrote</p>
            <p className="txt">{s.original}</p>
          </div>
          <div className="b-col b-new">
            <p className="label-h pen-text">Suggested rewrite</p>
            {s.status === "ACCEPTED" && s.finalText ? (
              <p className="txt">{s.finalText}</p>
            ) : (
              <p className="txt">
                {parts.map((p, i) => {
                  if (!p.blank) return <Fragment key={i}>{p.text}</Fragment>;
                  const at = blankAt[i]!;
                  const v = values[at] ?? "";
                  const hint = p.text.slice(1, -1);
                  return (
                    <input
                      key={i}
                      className={cx("ph", v.trim() && "filled")}
                      type="text"
                      value={v}
                      placeholder={p.text}
                      readOnly={!open}
                      maxLength={40}
                      autoComplete="off"
                      aria-label={`Fill in: ${hint}`}
                      aria-invalid={invalid && !v.trim() ? true : undefined}
                      style={{ width: `${Math.max(hint.length + 3, v.length + 2, 6)}ch` }}
                      onChange={(e) => {
                        const next = [...values];
                        next[at] = e.target.value;
                        setValues(next);
                      }}
                    />
                  );
                })}
              </p>
            )}
          </div>
        </div>
        {s.why && <p className="b-why">{s.why}</p>}
        <div className="b-actions">
          {open ? (
            <>
              <Button
                pending={busy}
                onClick={async () => {
                  if (await decide("ACCEPTED")) nudge(1);
                }}
              >
                Accept rewrite
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={async () => {
                  if (await decide("REJECTED")) nudge(-1);
                }}
              >
                Keep original
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" pending={busy} onClick={() => void onDecide("PENDING", [])}>
              Undo
            </Button>
          )}
        </div>
      </article>
    </li>
  );
}
