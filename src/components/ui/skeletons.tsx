import type { ReactNode } from "react";

/** Loading skeletons shaped like the pages they stand in for. */

export function HeadSkeleton({ actions = true }: { actions?: boolean }) {
  return (
    <div className="page-head" aria-hidden="true">
      <div style={{ width: "min(420px, 80vw)" }}>
        <div className="sk sk-l w30" />
        <div className="sk sk-t" style={{ width: "100%" }} />
      </div>
      {actions && <div className="sk" style={{ width: 140, height: 40 }} />}
    </div>
  );
}

export function CardSkeleton({ lines = 4, chips = false, tall = false }: { lines?: number; chips?: boolean; tall?: boolean }) {
  const widths = ["w80", "w60", "w90", "w70", "w50"];
  return (
    <div className="card pad" aria-hidden="true">
      <div className="sk sk-h" />
      {chips && (
        <div className="sk-chips">
          <i className="sk" />
          <i className="sk" />
          <i className="sk" />
          <i className="sk" />
        </div>
      )}
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`sk sk-l ${widths[i % widths.length]}`} />
      ))}
      {tall && <div className="sk sk-box mt" />}
    </div>
  );
}

export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <p className="sr-only">{label}</p>
      {children}
    </div>
  );
}
