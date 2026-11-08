"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/client/api";
import { STATUS_LABEL, STATUSES, type JobStatus } from "@/client/constants";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface Props {
  matchId: string;
  resumeId: string;
  jobId: string;
  status: JobStatus;
  sourceUrl: string | null;
}

export function ReportActions({ matchId, resumeId, jobId, status: initial, sourceUrl }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [rerunning, setRerunning] = useState(false);
  const [status, setStatus] = useState(initial);
  const [savingStatus, setSavingStatus] = useState(false);

  const rerun = async () => {
    setRerunning(true);
    try {
      await api("/api/matches", { json: { resumeId, jobId } });
      toast("Re-scored with the current version of this resume. Your trays are kept.");
      router.refresh();
    } catch (err) {
      toast(errorMessage(err), { type: "error" });
    } finally {
      setRerunning(false);
    }
  };

  const changeStatus = async (next: JobStatus) => {
    const prev = status;
    setStatus(next);
    setSavingStatus(true);
    try {
      await api(`/api/jobs/${jobId}`, { method: "PATCH", json: { status: next } });
      toast(`Tracker: marked as ${STATUS_LABEL[next]}.`, { action: { label: "Open tracker", href: "/tracker" } });
    } catch (err) {
      setStatus(prev);
      toast(errorMessage(err), { type: "error" });
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <div className="report-actions">
      <label className="status-field">
        Tracker status
        <select value={status} disabled={savingStatus} onChange={(e) => changeStatus(e.target.value as JobStatus)}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      {sourceUrl && (
        <a className="btn btn-ghost" href={sourceUrl} target="_blank" rel="noopener noreferrer">
          Open posting
        </a>
      )}
      <Button variant="ghost" pending={rerunning} onClick={rerun}>
        Re-run
      </Button>
      <Link className="btn" href={`/match/${matchId}/bullets`}>
        Improve bullets
      </Link>
    </div>
  );
}
