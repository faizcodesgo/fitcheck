"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { attachFlick } from "@/client/gestures";
import { clamp, Spring, SPRINGS } from "@/client/spring";
import { AlertIcon, CheckIcon, PenIcon } from "./icons";

export type ToastType = "success" | "error" | "info";

export interface ToastOptions {
  type?: ToastType;
  /** A follow-up: either a link or a callback. */
  action?: { label: string; href?: string; run?: () => void };
  timeout?: number;
}

interface ToastItem extends Required<Pick<ToastOptions, "type" | "timeout">> {
  id: number;
  message: string;
  action?: ToastOptions["action"];
  closing: boolean;
}

type Push = (message: string, opts?: ToastOptions) => void;

const ToastContext = createContext<Push>(() => {});

/** Show a spring toast: success by default; errors stay a little longer. */
export function useToast(): Push {
  return useContext(ToastContext);
}

const MAX_OPEN = 3;
let seq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback<Push>((message, opts = {}) => {
    const type = opts.type ?? "success";
    const item: ToastItem = { id: ++seq, message, type, action: opts.action, timeout: opts.timeout ?? (type === "error" ? 7000 : 4800), closing: false };
    setItems((list) => {
      const next = [...list, item];
      const open = next.filter((t) => !t.closing);
      if (open.length <= MAX_OPEN) return next;
      const oldest = open[0]!.id;
      return next.map((t) => (t.id === oldest ? { ...t, closing: true } : t));
    });
  }, []);

  const remove = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite" aria-relevant="additions">
        {items.map((t) => (
          <ToastView key={t.id} item={t} onGone={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const ICON = { success: CheckIcon, error: AlertIcon, info: PenIcon } as const;

function ToastView({ item, onGone }: { item: ToastItem; onGone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<(dir: number) => void>(() => {});
  const gone = useEffectEvent(() => onGone(item.id));
  const Icon = ICON[item.type];

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = new Spring([0, 40], SPRINGS.snap, ([x = 0, y = 0]) => {
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.style.opacity = String(clamp(1 - y / 40, 0, 1) * (1 - Math.min(Math.abs(x) / 260, 1)));
    });
    s.jump([0, 40]).to([0, 0]);
    let closed = false;
    let timer = setTimeout(() => close(0), item.timeout);
    function close(dir: number) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      s.to(dir ? [dir * 320, 0] : [0, 40], { onRest: () => gone() });
    }
    closeRef.current = close;
    const pause = () => clearTimeout(timer);
    const resume = () => {
      if (!closed) timer = setTimeout(() => close(0), 2400);
    };
    el.addEventListener("pointerenter", pause);
    el.addEventListener("pointerleave", resume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    const off = attachFlick(el, {
      onMove: (dx) => s.jump([dx, 0]),
      onRelease: (dx, vx) => {
        if (Math.abs(dx) > 90 || Math.abs(vx) > 700) close(Math.sign(dx || vx));
        else s.to([0, 0], { velocity: [vx, 0] });
      },
    });
    return () => {
      clearTimeout(timer);
      off();
      s.stop();
      el.removeEventListener("pointerenter", pause);
      el.removeEventListener("pointerleave", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
    };
  }, [item.timeout]);

  useEffect(() => {
    if (item.closing) closeRef.current(0);
  }, [item.closing]);

  const act = item.action;
  return (
    <div ref={ref} className={`toast ${item.type}`} role={item.type === "error" ? "alert" : "status"}>
      <Icon />
      <div>
        {item.message}
        {act?.href && (
          <Link className="t-act" href={act.href} onClick={() => closeRef.current(0)}>
            {act.label}
          </Link>
        )}
        {act && !act.href && (
          <button
            type="button"
            className="t-act"
            onClick={() => {
              act.run?.();
              closeRef.current(0);
            }}
          >
            {act.label}
          </button>
        )}
      </div>
      <button className="toast-x" type="button" aria-label="Dismiss" onClick={() => closeRef.current(0)}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
