"use client";

import { useRef, type KeyboardEvent } from "react";
import { pop } from "@/client/spring";
import { TRACKS, type TrackId } from "@/lib/builder/tracks";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Ten company tracks as a single-select radio group; arrow keys move and select. */
export function TrackPicker({ value, onChange, disabled }: { value: TrackId; onChange: (t: TrackId) => void; disabled?: boolean }) {
  const groupRef = useRef<HTMLDivElement>(null);

  const select = (i: number, focus: boolean) => {
    const t = TRACKS[i];
    const btn = groupRef.current?.querySelectorAll<HTMLButtonElement>(".track")[i];
    if (!t) return;
    if (btn) {
      if (focus) btn.focus();
      btn.scrollIntoView({ block: "nearest", inline: "nearest" });
      pop(btn);
    }
    onChange(t.id);
  };

  const onKey = (e: KeyboardEvent, i: number) => {
    const d = STEP[e.key];
    if (!d) return;
    e.preventDefault();
    select((i + d + TRACKS.length) % TRACKS.length, true);
  };

  return (
    <div ref={groupRef} className="tracks" role="radiogroup" aria-label="Which kind of company are you aiming for?">
      {TRACKS.map((t, i) => {
        const on = t.id === value;
        return (
          <button key={t.id} className="track" type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} disabled={disabled} onClick={() => select(i, false)} onKeyDown={(e) => onKey(e, i)}>
            <strong>{t.name}</strong>
            <span className="muted">{t.look}</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path pathLength="1" d="M4 10.5l4 4 8-9" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
