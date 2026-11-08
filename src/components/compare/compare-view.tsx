"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/client/api";
import { useFlip } from "@/client/flip";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/ui/skeletons";
import { Segmented } from "@/components/ui/segmented";
import { EmptySheetArt, EmptyState, ErrorCard } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import type { CompareRow } from "@/server/compare";
import { CompareRows } from "./compare-rows";

type Mode = "resume-vs-jobs" | "resumes-vs-job";
const MAX = 6;

interface Props {
  resumes: { id: string; label: string }[];
  jobs: { id: string; company: string; role: string }[];
}

interface Item {
  id: string;
  title: string;
  sub: string;
}

function CheckList({ items, chosen, onToggle, legend }: { items: Item[]; chosen: string[]; onToggle: (id: string) => void; legend: string }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="flabel">
        {legend} <span className="hint">({chosen.length} of up to {MAX})</span>
      </legend>
      <div className="check-list">
        {items.map((it) => {
          const on = chosen.includes(it.id);
          return (
            <label key={it.id}>
              <input className="check" type="checkbox" checked={on} disabled={!on && chosen.length >= MAX} onChange={() => onToggle(it.id)} />
              <span>
                <strong>{it.title}</strong>
                <span className="sub" style={{ display: "block" }}>
                  {it.sub}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CompareView({ resumes, jobs }: Props) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("resume-vs-jobs");
  const [single, setSingle] = useState<{ resume: string; job: string }>({ resume: resumes[0]?.id ?? "", job: jobs[0]?.id ?? "" });
  const [chosen, setChosen] = useState<{ jobs: string[]; resumes: string[] }>({ jobs: [], resumes: [] });
  const [rows, setRows] = useState<CompareRow[] | null>(null);
  const [sorted, setSorted] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flip = useFlip(`${rows?.map((r) => r.id).join()}|${sorted}`, 24);

  const many = mode === "resume-vs-jobs" ? chosen.jobs : chosen.resumes;
  const pickOrder = (list: CompareRow[]) => [...list].sort((a, b) => many.indexOf(a.id) - many.indexOf(b.id));
  const shown = rows ? (sorted ? [...rows].sort((a, b) => b.score - a.score) : pickOrder(rows)) : null;

  const toggle = (id: string) => {
    const field = mode === "resume-vs-jobs" ? "jobs" : "resumes";
    setChosen((c) => ({ ...c, [field]: c[field].includes(id) ? c[field].filter((x) => x !== id) : [...c[field], id] }));
  };

  const run = async () => {
    setPending(true);
    setError(null);
    try {
      const body = mode === "resume-vs-jobs" ? { mode, resumeId: single.resume, jobIds: chosen.jobs } : { mode, jobId: single.job, resumeIds: chosen.resumes };
      const res = await api<{ rows: CompareRow[] }>("/api/compare", { json: body });
      // Show them in the order picked, then let them spring into rank.
      setSorted(false);
      setRows(res.rows);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          flip.snapshot();
          setSorted(true);
        }),
      );
    } catch (err) {
      setError(errorMessage(err));
      toast("The comparison didn't finish.", { type: "error" });
    } finally {
      setPending(false);
    }
  };

  if (resumes.length === 0 || jobs.length === 0)
    return (
      <EmptyState
        art={<EmptySheetArt />}
        title="Nothing to compare yet"
        actions={
          <Link className="btn" href={resumes.length ? "/match/new" : "/dashboard"}>
            {resumes.length ? "Match a job description" : "Upload a resume"}
          </Link>
        }
      >
        <p>Compare needs at least one resume and one job description. Each match you run adds a job here.</p>
      </EmptyState>
    );

  const title = mode === "resume-vs-jobs" ? "Same resume, different jobs. Apply where the bar is longest, or close the gap first." : "Same job, different resumes. Send the version with the longest bar.";

  return (
    <>
      <div className="card pad">
        <Segmented
          label="Compare mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setRows(null);
            setError(null);
          }}
          options={[
            { value: "resume-vs-jobs", label: "One resume vs several JDs" },
            { value: "resumes-vs-job", label: "Several versions vs one JD" },
          ]}
        />
        <p className="muted small" style={{ marginTop: 12 }}>
          {title}
        </p>
        <div className="cmp-pick mt">
          {mode === "resume-vs-jobs" ? (
            <>
              <div className="field" style={{ marginTop: 0 }}>
                <label htmlFor="c-resume">Resume version</label>
                <select id="c-resume" value={single.resume} onChange={(e) => setSingle((s) => ({ ...s, resume: e.target.value }))}>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <CheckList legend="Job descriptions" items={jobs.map((j) => ({ id: j.id, title: j.company, sub: j.role }))} chosen={chosen.jobs} onToggle={toggle} />
            </>
          ) : (
            <>
              <div className="field" style={{ marginTop: 0 }}>
                <label htmlFor="c-job">Job description</label>
                <select id="c-job" value={single.job} onChange={(e) => setSingle((s) => ({ ...s, job: e.target.value }))}>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.company} · {j.role}
                    </option>
                  ))}
                </select>
              </div>
              <CheckList legend="Resume versions" items={resumes.map((r) => ({ id: r.id, title: r.label, sub: "" }))} chosen={chosen.resumes} onToggle={toggle} />
            </>
          )}
        </div>
        <div className="row-gap">
          <Button pending={pending} disabled={many.length === 0} onClick={run}>
            {many.length ? `Compare ${many.length}` : "Pick at least one"}
          </Button>
          <p className="muted small" style={{ alignSelf: "center" }}>
            Pairs you haven&apos;t matched yet are scored now, so this can take a few seconds each.
          </p>
        </div>
      </div>

      <div className="mt" aria-live="polite">
        {pending ? (
          <div aria-busy="true">
            <p className="sk-status">Scoring each pair. Saved reports are reused…</p>
            <div className="mt">
              <CardSkeleton lines={4} />
            </div>
          </div>
        ) : error ? (
          <ErrorCard title="We couldn't compare those" actions={<Button onClick={run}>Try again</Button>}>
            {error}
          </ErrorCard>
        ) : shown ? (
          <div className="card pad">
            <div className="cmp-head">
              <h2 className="h3">{mode === "resume-vs-jobs" ? `${resumes.find((r) => r.id === single.resume)?.label ?? "Resume"} against ${shown.length} jobs` : `${shown.length} versions against ${jobs.find((j) => j.id === single.job)?.company ?? "this job"}`}</h2>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={sorted}
                onClick={() => {
                  flip.snapshot();
                  setSorted((s) => !s);
                }}
              >
                {sorted ? "Sorted by fit" : "Your order"}
              </Button>
            </div>
            <CompareRows rows={shown} flip={flip} />
          </div>
        ) : null}
      </div>
    </>
  );
}
