import type { ReactNode } from "react";
import { vars } from "@/client/cx";
import { BigAlertIcon, PenIcon } from "./icons";

export function ErrorCard({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="card pad error-card" role="alert">
      <BigAlertIcon />
      <div>
        <h2 className="h3">{title}</h2>
        <p className="muted">{children}</p>
        {actions && <div className="row-gap">{actions}</div>}
      </div>
    </div>
  );
}

/** A blank sheet with a pen squiggle and a caret: "nothing here yet". */
export function EmptySheetArt() {
  return (
    <svg className="empty-art" viewBox="0 0 220 160" aria-hidden="true">
      <rect className="ea-paper" x="50" y="14" width="120" height="140" rx="4" />
      <path className="ea-line" d="M70 44h80M70 60h64M70 76h72M70 100h52M70 116h76" />
      <path className="ink-draw" pathLength="1" d="M60 132c18-6 30 8 46 2s24-14 40-6 16 10 28 4" />
      <path className="ea-caret ink-draw" pathLength="1" d="M150 56l8-14 8 14" />
    </svg>
  );
}

/** A sheet with a magnifier drawn in pen: "searched, found nothing". */
export function EmptySearchArt() {
  return (
    <svg className="empty-art" viewBox="0 0 220 160" aria-hidden="true">
      <rect className="ea-paper" x="50" y="14" width="120" height="140" rx="4" />
      <path className="ea-line" d="M70 44h80M70 60h64M70 76h72" />
      <path className="ink-draw" pathLength="1" d="M78 104c0-14 12-24 26-24s26 10 26 24-12 24-26 24-26-10-26-24zM124 122l18 18" />
    </svg>
  );
}

export function EmptyState({ art, title, children, actions }: { art: ReactNode; title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="empty card">
      {art}
      <h2 className="h2">{title}</h2>
      <div className="muted">{children}</div>
      {actions && <div className="row-gap">{actions}</div>}
    </div>
  );
}

export function Honest({ children }: { children: ReactNode }) {
  return (
    <p className="honest">
      <PenIcon />
      <span>{children}</span>
    </p>
  );
}

/** Hand-drawn circle around matched or best things. */
export function CircleMark({ delay = 0 }: { delay?: number }) {
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="ink-draw" style={vars({ "--d": `${delay}s` })} aria-hidden="true">
      <path pathLength="1" d="M8 22C8 8 40 4 62 5s34 6 32 17-30 15-52 14S4 31 9 15" />
    </svg>
  );
}

export function UnderMark({ delay = 0 }: { delay?: number }) {
  return (
    <svg viewBox="0 0 200 10" preserveAspectRatio="none" className="ink-draw" style={vars({ "--d": `${delay}s` })} aria-hidden="true">
      <path pathLength="1" d="M2 6c20-4 40 3 60 0s40-3 60 0 40 2 76-1" />
    </svg>
  );
}
