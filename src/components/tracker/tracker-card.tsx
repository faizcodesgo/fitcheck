"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import { STATUS_LABEL, STATUSES, type JobStatus } from "@/client/constants";
import { cx } from "@/client/cx";
import type { FlipGroup } from "@/client/flip";
import { attachDrag, type DropZone } from "@/client/gestures";
import { GripIcon } from "@/components/ui/icons";

export interface TrackedJob {
  id: string;
  company: string;
  role: string;
  status: JobStatus;
  appliedAt: string | null;
  score: number | null;
  matchId: string | null;
}

interface Props {
  job: TrackedJob;
  flip: FlipGroup;
  zones: () => DropZone[];
  onStatus: (status: JobStatus, velocity?: [number, number]) => void;
  onApplied: (day: string | null) => void;
  onDelete: () => void;
}

export function TrackerCard({ job, flip, zones, onStatus, onApplied, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const drop = useEffectEvent((zone: string, v: [number, number]) => {
    if (zone === job.status) return false;
    onStatus(zone as JobStatus, v);
    return true;
  });
  const getZones = useEffectEvent(() => zones());

  useEffect(() => {
    const el = flip.node(job.id);
    if (!el) return;
    return attachDrag(el, { zones: () => getZones(), magnet: 0, touchHandle: ".grip", ignore: "select, input, a, button:not(.grip)", onDrop: (z, v) => drop(z, v) });
  }, [flip, job.id]);

  return (
    <li ref={flip.ref(job.id)} className="card app">
      <div className="app-top">
        <div>
          <p className="app-co">{job.company}</p>
          <p className="app-role">{job.role}</p>
        </div>
        {job.matchId && job.score !== null ? (
          <Link className={cx("app-score", job.score < 50 && "low")} href={`/match/${job.matchId}`} aria-label={`Fit ${job.score}, open the report`}>
            {job.score}
          </Link>
        ) : (
          <span className="app-score none" title="No match report yet">
            —
          </span>
        )}
      </div>
      <div className="app-foot">
        <div className="app-row">
          <label className="sr-only" htmlFor={`st-${job.id}`}>
            Status for {job.company}
          </label>
          <select id={`st-${job.id}`} value={job.status} onChange={(e) => onStatus(e.target.value as JobStatus)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <button className="grip" type="button" aria-hidden="true" tabIndex={-1}>
            <GripIcon />
          </button>
        </div>
        <div className="app-row">
          <label htmlFor={`ap-${job.id}`}>Applied</label>
          <input id={`ap-${job.id}`} type="date" value={job.appliedAt ?? ""} onChange={(e) => onApplied(e.target.value || null)} />
        </div>
        <div className="app-row">
          {job.matchId ? (
            <Link className="link" href={`/match/${job.matchId}`}>
              Report
            </Link>
          ) : (
            <span />
          )}
          <button
            className="link"
            type="button"
            onClick={() => (confirming ? onDelete() : setConfirming(true))}
            onBlur={() => setConfirming(false)}
          >
            {confirming ? "Click again to delete" : "Delete"}
          </button>
        </div>
      </div>
    </li>
  );
}
