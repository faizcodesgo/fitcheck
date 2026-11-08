"use client";

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { Spring, SPRINGS } from "@/client/spring";

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  labelledBy?: string;
  className?: string;
  disabled?: boolean;
}

/** Radio group drawn as a segmented control; the thumb slides on a spring. */
export function Segmented<T extends string>({ options, value, onChange, label, labelledBy, className, disabled }: Props<T>) {
  const groupRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const springRef = useRef<Spring | null>(null);
  const placedRef = useRef(false);

  useLayoutEffect(() => {
    const group = groupRef.current;
    const thumb = thumbRef.current;
    if (!group || !thumb) return;
    if (!springRef.current)
      springRef.current = new Spring([0, 0], SPRINGS.ui, ([x = 0, w = 0]) => {
        thumb.style.transform = `translateX(${x}px)`;
        thumb.style.width = `${w}px`;
      });
    const spring = springRef.current;
    const place = (instant: boolean) => {
      const btn = group.querySelector<HTMLButtonElement>('button[aria-checked="true"]');
      if (!btn) return;
      const target = [btn.offsetLeft, btn.offsetWidth];
      if (instant) spring.jump(target);
      else spring.to(target);
    };
    place(!placedRef.current);
    placedRef.current = true;
    const ro = new ResizeObserver(() => place(true));
    ro.observe(group);
    return () => ro.disconnect();
  }, [value]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = options[(i + (e.key === "ArrowRight" ? 1 : options.length - 1)) % options.length]!;
    onChange(next.value);
    groupRef.current?.querySelectorAll("button")[options.indexOf(next)]?.focus();
  };

  return (
    <div ref={groupRef} className={`seg ${className ?? ""}`} role="radiogroup" aria-label={label} aria-labelledby={labelledBy}>
      <span ref={thumbRef} className="seg-thumb" aria-hidden="true" />
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
