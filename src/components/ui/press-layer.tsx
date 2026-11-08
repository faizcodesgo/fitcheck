"use client";

import { useEffect } from "react";
import { scaleSpring } from "@/client/spring";

const PRESSABLE = ".btn, .version, .seg button, .top-btn, .next-card, .track, .chip.miss";

/** Every button-like element squashes on press and springs back with a little overshoot. */
export function PressLayer() {
  useEffect(() => {
    let pressed: HTMLElement | null = null;
    const down = (e: PointerEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(PRESSABLE);
      if (!el || el.matches(":disabled, [aria-disabled='true']")) return;
      pressed = el;
      scaleSpring(el).to(0.955);
    };
    const up = () => {
      if (pressed) scaleSpring(pressed).to(1, { velocity: [3] });
      pressed = null;
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
    };
  }, []);
  return null;
}
