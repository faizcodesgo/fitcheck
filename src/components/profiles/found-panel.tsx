"use client";

import { useEffect, useRef } from "react";
import { cx } from "@/client/cx";
import { clamp, prefersReducedMotion, Spring, SPRINGS } from "@/client/spring";
import { SOURCE_LABEL, type ProfileKind } from "@/lib/profiles/types";
import { KIND_ORDER, type SourceView } from "./types";

interface Props {
  sources: Partial<Record<ProfileKind, SourceView>>;
  pending: ProfileKind[];
  /** The group that was just imported; its items spring in one after another. */
  fresh: ProfileKind | null;
  onToggle: (kind: ProfileKind, itemId: string, include: boolean) => void;
}

function Group({ s, fresh, onToggle }: { s: SourceView; fresh: boolean; onToggle: Props["onToggle"] }) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!fresh || !list) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    Array.from(list.children).forEach((n, i) => {
      const el = n as HTMLElement;
      const sp = new Spring([14, 0], SPRINGS.snap, ([y = 0, o = 1]) => {
        el.style.transform = y ? `translateY(${y}px)` : "";
        el.style.opacity = String(clamp(o, 0, 1));
      });
      sp.jump([14, 0]);
      timers.push(setTimeout(() => sp.to([0, 1]), prefersReducedMotion() ? 0 : i * 45));
    });
    return () => timers.forEach(clearTimeout);
  }, [fresh]);

  const ticked = s.items.filter((i) => i.include).length;
  return (
    <section className="f-group" aria-label={SOURCE_LABEL[s.kind]}>
      <div className="f-group-h">
        <strong>{SOURCE_LABEL[s.kind]}</strong>
        <span className="mono">
          {s.handle} · {ticked}/{s.items.length}
        </span>
      </div>
      <ul ref={listRef}>
        {s.items.map((item) => (
          <li key={item.id} className={cx("f-item", !item.include && "off")}>
            <label>
              <input className="check" type="checkbox" checked={item.include} onChange={(e) => onToggle(s.kind, item.id, e.target.checked)} aria-describedby={`d-${item.id}`} />
              <span>
                <span className="t">{item.title}</span>
                <span className="d" id={`d-${item.id}`}>
                  {item.detail}
                </span>
                {!item.include && item.reason && <span className="why">{item.reason}</span>}
              </span>
            </label>
            <span className="src-tag">{item.section.toLowerCase()}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function GroupSkeleton({ kind }: { kind: ProfileKind }) {
  return (
    <section className="f-group" aria-busy="true" aria-label={`Reading ${SOURCE_LABEL[kind]}`}>
      <div className="f-group-h">
        <strong>{SOURCE_LABEL[kind]}</strong>
        <span className="mono">reading…</span>
      </div>
      <div className="sk sk-l w80 mt" />
      <div className="sk sk-l w60" />
      <div className="sk sk-l w70" />
    </section>
  );
}

/** Everything imported, grouped by source, each with a "use in resume" tick. */
export function FoundPanel({ sources, pending, fresh, onToggle }: Props) {
  const all = KIND_ORDER.flatMap((k) => sources[k]?.items ?? []);
  const ticked = all.filter((i) => i.include).length;
  const shown = KIND_ORDER.filter((k) => sources[k] || pending.includes(k));
  return (
    <section className="card pad found" aria-labelledby="foundH">
      <div className="sec-head">
        <h2 className="h3" id="foundH">
          What we found
        </h2>
        {all.length > 0 && (
          <span className="mono small muted" aria-live="polite">
            {ticked} of {all.length} ticked for resumes
          </span>
        )}
      </div>
      <p className="muted small">Ticked items can go into a resume the builder makes. Each keeps a tag showing where it came from. Items you untick stay out.</p>
      <div aria-live="polite">
        {shown.length === 0 ? (
          <p className="found-empty">Import a source on the left to see what we found.</p>
        ) : (
          shown.map((k) => (pending.includes(k) || !sources[k] ? <GroupSkeleton key={k} kind={k} /> : <Group key={k} s={sources[k]!} fresh={fresh === k} onToggle={onToggle} />))
        )}
      </div>
    </section>
  );
}
