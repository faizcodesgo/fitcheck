"use client";

import { useEffect, useEffectEvent } from "react";
import { cx } from "@/client/cx";
import type { FlipGroup } from "@/client/flip";
import { attachDrag, type DropZone } from "@/client/gestures";

export type Tray = "home" | "have" | "learn";

const SAYS: Record<Tray, string> = {
  home: "missing",
  have: "you have used this, counted in the projected score",
  learn: "plan to learn",
};

interface Props {
  skillKey: string;
  label: string;
  kind: "must" | "nice";
  tray: Tray;
  flip: FlipGroup;
  zones: () => DropZone[];
  onDrop: (tray: Tray, velocity: [number, number]) => boolean;
  onCycle: () => void;
}

/** A missing skill you can throw into a tray, or press Enter on to cycle missing → used → learn. */
export function MissingChip({ skillKey, label, kind, tray, flip, zones, onDrop, onCycle }: Props) {
  const drop = useEffectEvent((zone: string, v: [number, number]) => onDrop(zone as Tray, v));
  const getZones = useEffectEvent(() => zones());

  useEffect(() => {
    const el = flip.node(skillKey);
    if (!el) return;
    return attachDrag(el, { zones: () => getZones(), onDrop: (z, v) => drop(z, v) });
  }, [flip, skillKey]);

  return (
    <li>
      <button
        ref={flip.ref(skillKey)}
        type="button"
        className={cx("chip miss", kind === "nice" && "soft", tray === "have" && "in-have", tray === "learn" && "in-learn")}
        aria-label={`${label}, ${kind === "must" ? "must-have" : "nice-to-have"}: ${SAYS[tray]}. Press Enter to move.`}
        onClick={onCycle}
      >
        {label}
      </button>
    </li>
  );
}
