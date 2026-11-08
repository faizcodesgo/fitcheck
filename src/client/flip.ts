"use client";

import { useLayoutEffect, useState } from "react";
import { nodeSpring, prefersReducedMotion } from "./spring";

type RefCallback = (el: HTMLElement | null) => (() => void) | void;

/**
 * FLIP by key: snapshot where keyed elements are on screen, let React re-render (even into a
 * different list, which remounts the element), then spring each one from its old spot to its new one.
 */
export class FlipGroup {
  private nodes = new Map<string, HTMLElement>();
  private before = new Map<string, DOMRect>();
  private refs = new Map<string, RefCallback>();
  private velocity: [number, number] = [0, 0];
  private focusKey: string | null = null;

  constructor(private readonly stagger = 0) {}

  ref(key: string): RefCallback {
    let cb = this.refs.get(key);
    if (!cb) {
      cb = (el) => {
        if (!el) return;
        this.nodes.set(key, el);
        return () => {
          if (this.nodes.get(key) === el) this.nodes.delete(key);
        };
      };
      this.refs.set(key, cb);
    }
    return cb;
  }

  node(key: string): HTMLElement | undefined {
    return this.nodes.get(key);
  }

  /** Call right before the state change that moves things. */
  snapshot(opts: { velocity?: [number, number]; focus?: string } = {}): void {
    this.before.clear();
    for (const [key, el] of this.nodes) this.before.set(key, el.getBoundingClientRect());
    this.velocity = opts.velocity ?? [0, 0];
    this.focusKey = opts.focus ?? null;
  }

  play(): void {
    if (this.before.size === 0) return;
    const reduced = prefersReducedMotion();
    let i = 0;
    for (const [key, rect] of this.before) {
      const el = this.nodes.get(key);
      if (!el) continue;
      const s = nodeSpring(el);
      s.jump([0, 0, 0]);
      const now = el.getBoundingClientRect();
      const dx = rect.left - now.left;
      const dy = rect.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      s.jump([dx, dy, 0]);
      const [vx, vy] = this.velocity;
      const go = () => s.to([0, 0, 0], { velocity: [vx * 0.3, vy * 0.3, 0] });
      if (this.stagger && !reduced) setTimeout(go, i++ * this.stagger);
      else go();
    }
    this.before.clear();
    if (this.focusKey) this.nodes.get(this.focusKey)?.focus({ preventScroll: true });
    this.focusKey = null;
  }
}

/** A FlipGroup that plays after every commit where `trigger` changed. */
export function useFlip(trigger: unknown, stagger = 0): FlipGroup {
  const [group] = useState(() => new FlipGroup(stagger));
  useLayoutEffect(() => {
    group.play();
  }, [group, trigger]);
  return group;
}
