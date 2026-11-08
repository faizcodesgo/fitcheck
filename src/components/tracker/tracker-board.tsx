"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/client/api";
import { STATUS_LABEL, STATUSES, type JobStatus } from "@/client/constants";
import { useFlip } from "@/client/flip";
import { isoDay } from "@/client/format";
import { ZoneRegistry } from "@/client/gestures";
import { EmptySheetArt, EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { TrackerCard, type TrackedJob } from "./tracker-card";

const MOVED: Partial<Record<JobStatus, (co: string) => string>> = {
  INTERVIEW: (co) => `${co} moved to Interview. The report lists the skills to prepare.`,
  OFFER: (co) => `Offer from ${co}. Well done.`,
  REJECTED: (co) => `${co} marked rejected. It stays in your history.`,
};

export function TrackerBoard({ initial }: { initial: TrackedJob[] }) {
  const toast = useToast();
  const [jobs, setJobs] = useState(initial);
  const [zones] = useState(() => new ZoneRegistry());
  const flip = useFlip(jobs, 20);

  const patch = (id: string, change: Partial<TrackedJob>) => setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...change } : j)));

  const setStatus = async (job: TrackedJob, status: JobStatus, velocity?: [number, number]) => {
    if (status === job.status) return;
    const before = { status: job.status, appliedAt: job.appliedAt };
    // Moving to Applied stamps today's date unless one is set; the server does the same.
    const appliedAt = status === "APPLIED" && !job.appliedAt ? isoDay(new Date()) : job.appliedAt;
    flip.snapshot({ velocity });
    setJobs((list) => [{ ...job, status, appliedAt }, ...list.filter((j) => j.id !== job.id)]);
    try {
      await api(`/api/jobs/${job.id}`, { method: "PATCH", json: { status } });
      toast(MOVED[status]?.(job.company) ?? `${job.company} moved to ${STATUS_LABEL[status]}.`, { type: status === "REJECTED" ? "info" : "success" });
    } catch (err) {
      flip.snapshot();
      patch(job.id, before);
      toast(errorMessage(err), { type: "error" });
    }
  };

  const setApplied = async (job: TrackedJob, day: string | null) => {
    const before = job.appliedAt;
    patch(job.id, { appliedAt: day });
    try {
      await api(`/api/jobs/${job.id}`, { method: "PATCH", json: { appliedAt: day } });
    } catch (err) {
      patch(job.id, { appliedAt: before });
      toast(errorMessage(err), { type: "error" });
    }
  };

  const remove = async (job: TrackedJob) => {
    flip.snapshot();
    setJobs((list) => list.filter((j) => j.id !== job.id));
    try {
      await api(`/api/jobs/${job.id}`, { method: "DELETE" });
      toast(`${job.company} removed, with its match reports.`);
    } catch (err) {
      setJobs((list) => [job, ...list]);
      toast(errorMessage(err), { type: "error" });
    }
  };

  if (jobs.length === 0)
    return (
      <EmptyState
        art={<EmptySheetArt />}
        title="No applications tracked yet"
        actions={
          <>
            <Link className="btn" href="/match/new">
              Match a job description
            </Link>
            <Link className="btn btn-ghost" href="/openings">
              Find openings
            </Link>
          </>
        }
      >
        <p>Every job description you match lands here as Saved. Move it along as you apply, interview and hear back.</p>
      </EmptyState>
    );

  return (
    <div className="board">
      {STATUSES.map((status) => {
        const list = jobs.filter((j) => j.status === status);
        return (
          <section key={status} ref={zones.ref(status)} className={`col ${status.toLowerCase()}`} aria-labelledby={`c-${status}`}>
            <h2 className="col-h" id={`c-${status}`}>
              {STATUS_LABEL[status]} <span className="mono">{list.length}</span>
            </h2>
            <ul className="col-list">
              {list.map((j) => (
                <TrackerCard
                  key={j.id}
                  job={j}
                  flip={flip}
                  zones={zones.list}
                  onStatus={(s, v) => void setStatus(j, s, v)}
                  onApplied={(d) => void setApplied(j, d)}
                  onDelete={() => void remove(j)}
                />
              ))}
              {list.length === 0 && <li className="col-empty">Drop a card here</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
