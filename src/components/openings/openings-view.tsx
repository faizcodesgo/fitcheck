"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, isAbort } from "@/client/api";
import { LOCATION_LABEL, LOCATIONS, type Location, type RoleType, type WithinDays } from "@/client/constants";
import { clamp, prefersReducedMotion, Spring, SPRINGS } from "@/client/spring";
import { useNow } from "@/client/use-now";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { EmptySearchArt, EmptyState, ErrorCard, Honest } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { TRACKS, type TrackId } from "@/lib/builder/tracks";
import type { OpeningsResult } from "@/server/openings";
import { OpeningRow } from "./opening-row";

interface Props {
  initialTrack: TrackId;
  savedUrls: string[];
}

const WEB_NOTE: Partial<Record<OpeningsResult["web"], string>> = {
  quota: "Today's Google Search quota is used up, so these results are from job boards only. It resets tomorrow.",
  failed: "Google Search didn't answer this time, so these results are from job boards only.",
  unavailable: "Google Search isn't set up on this server, so these results are from job boards only.",
};

function SkeletonRows() {
  return (
    <div className="op-list" aria-busy="true" aria-label="Searching job boards">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="op-sk">
          <div className="sk" />
          <div className="sk" />
          <div className="sk" />
          <div className="sk" />
          <div className="sk" />
        </div>
      ))}
    </div>
  );
}

export function OpeningsView({ initialTrack, savedUrls }: Props) {
  const toast = useToast();
  const now = useNow();
  const listRef = useRef<HTMLUListElement>(null);
  const [track, setTrack] = useState<TrackId>(initialTrack);
  const [roleType, setRoleType] = useState<RoleType>("internship");
  const [location, setLocation] = useState<Location>("india");
  const [days, setDays] = useState<WithinDays>(7);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ key: string; data: OpeningsResult | null; error: string | null } | null>(null);
  const [saved, setSaved] = useState(() => new Set(savedUrls));
  const [savingId, setSavingId] = useState<string | null>(null);
  const key = `${track}|${roleType}|${location}|${days}|${refresh}`;
  const loading = result?.key !== key;
  const data = loading ? null : (result?.data ?? null);
  const error = loading ? null : (result?.error ?? null);

  useEffect(() => {
    const ctrl = new AbortController();
    const q = new URLSearchParams({ track, roleType, location, withinDays: String(days) });
    if (refresh > 0) q.set("fresh", "1");
    api<OpeningsResult>(`/api/openings?${q}`, { signal: ctrl.signal })
      .then((data) => setResult({ key, data, error: null }))
      .catch((err: unknown) => {
        if (!isAbort(err)) setResult({ key, data: null, error: errorMessage(err) });
      });
    return () => ctrl.abort();
  }, [key, track, roleType, location, days, refresh]);

  useEffect(() => {
    const list = listRef.current;
    if (!data || !list) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    Array.from(list.children).forEach((n, i) => {
      const el = n as HTMLElement;
      const s = new Spring([18, 0], SPRINGS.snap, ([y = 0, o = 1]) => {
        el.style.transform = y ? `translateY(${y}px)` : "";
        el.style.opacity = String(clamp(o, 0, 1));
      });
      s.jump([18, 0]);
      timers.push(setTimeout(() => s.to([0, 1]), prefersReducedMotion() ? 0 : Math.min(i, 12) * 40));
    });
    return () => timers.forEach(clearTimeout);
  }, [data]);

  const save = async (openingId: string, url: string, company: string) => {
    setSavingId(openingId);
    try {
      const res = await api<{ id: string; created: boolean; notice: string | null }>("/api/openings/save", { json: { openingId, resumeId: null } });
      setSaved((s) => new Set(s).add(url));
      toast(res.created ? `${company} saved to your tracker.` : `${company} was already in your tracker.`, { action: { label: "Open tracker", href: "/tracker" } });
      if (res.notice) toast(res.notice, { type: "info" });
    } catch (err) {
      toast(errorMessage(err), { type: "error", timeout: 9000 });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <form className="card filters" aria-label="Filter openings" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="f-track">Track</label>
          <select id="f-track" value={track} onChange={(e) => setTrack(e.target.value as TrackId)}>
            {TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="flabel" id="f-type-l">
            Role type
          </span>
          <Segmented
            labelledBy="f-type-l"
            value={roleType}
            onChange={setRoleType}
            options={[
              { value: "internship", label: "Internship" },
              { value: "fulltime", label: "Full-time" },
            ]}
          />
        </div>
        <div className="field">
          <label htmlFor="f-loc">Location</label>
          <select id="f-loc" value={location} onChange={(e) => setLocation(e.target.value as Location)}>
            {LOCATIONS.map((l) => (
              <option key={l} value={l}>
                {LOCATION_LABEL[l]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-days">Posted within</label>
          <select id="f-days" value={days} onChange={(e) => setDays(Number(e.target.value) as WithinDays)}>
            <option value={1}>24 hours</option>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
          </select>
        </div>
        <Button variant="ghost" pending={loading && refresh > 0} disabled={loading} onClick={() => setRefresh((n) => n + 1)}>
          Refresh
        </Button>
      </form>

      <Honest>
        <strong>A snapshot, not every opening.</strong> We read public job boards (Greenhouse, Lever, Ashby) and, when the daily quota allows, Google Search, and only show links that load.
        {data && (data.resumeLabel ? <> Quick fit compares each posting&apos;s skills with your best resume, <span className="mono">{data.resumeLabel}</span>.</> : " Upload a resume to see a quick fit for each posting.")}
      </Honest>

      <div aria-live="polite">
        {loading ? (
          <SkeletonRows />
        ) : error ? (
          <ErrorCard title="The search didn't finish" actions={<Button onClick={() => setRefresh((n) => n + 1)}>Try again</Button>}>
            {error}
          </ErrorCard>
        ) : data ? (
          <>
            {(WEB_NOTE[data.web] || data.boardsFailed.length > 0) && (
              <div className="op-notes">
                {WEB_NOTE[data.web] && <p className="note-box calm">{WEB_NOTE[data.web]}</p>}
                {data.boardsFailed.length > 0 && <p className="note-box calm">Couldn&apos;t reach {data.boardsFailed.join(", ")} this time. Results from the other {data.boardsChecked - data.boardsFailed.length} boards are shown.</p>}
              </div>
            )}
            {data.openings.length === 0 ? (
              <EmptyState
                art={<EmptySearchArt />}
                title="No openings for these filters right now"
                actions={
                  (location !== "india" || days !== 30) && (
                    <Button
                      onClick={() => {
                        setLocation("india");
                        setDays(30);
                      }}
                    >
                      Widen to all of India, 30 days
                    </Button>
                  )
                }
              >
                <p>{data.boardsChecked === 0 ? "This track's companies mostly hire through their own portals, not public job boards." : "Try the other role type or a wider date range. Boards update most often early in the week."}</p>
                {data.portals.length > 0 && (
                  <ul className="portals">
                    {data.portals.map((p) => (
                      <li key={p.url}>
                        <a className="link" href={p.url} target="_blank" rel="noopener noreferrer">
                          {p.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </EmptyState>
            ) : (
              <>
                <div className="op-head">
                  <span>
                    {data.openings.length} opening{data.openings.length === 1 ? "" : "s"} from {data.boardsChecked} boards
                    {data.web === "used" ? " and Google Search" : ""}
                  </span>
                  <span>Sorted by quick fit</span>
                </div>
                <ul ref={listRef} className="op-list">
                  {data.openings.map((o) => (
                    <li key={o.id} className="op">
                      <OpeningRow o={o} now={now} saved={saved.has(o.url)} saving={savingId === o.id} onSave={() => void save(o.id, o.url, o.company)} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : null}
      </div>
    </>
  );
}
