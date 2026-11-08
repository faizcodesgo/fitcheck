"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, apiBlob, errorMessage, isAbort } from "@/client/api";
import { useFlip } from "@/client/flip";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/ui/skeletons";
import { ErrorCard } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import type { BuiltResume, LineSource } from "@/lib/builder/assemble";
import { TRACK_BY_ID, type TrackId } from "@/lib/builder/tracks";
import { PROFILE_KINDS, SOURCE_LABEL, type ProfileKind } from "@/lib/profiles/types";
import { BuiltSheet, SourceTag } from "./built-sheet";
import { TrackPicker } from "./track-picker";

interface Props {
  resumes: { id: string; label: string }[];
  linked: ProfileKind[];
  initialTrack: TrackId;
}

const shortName = (t: TrackId) => TRACK_BY_ID.get(t)!.name.split(/[ /(]/)[0]!.replace(/-.*$/, "");

export function BuilderView({ resumes, linked, initialTrack }: Props) {
  const toast = useToast();
  const [track, setTrack] = useState<TrackId>(initialTrack);
  const [base, setBase] = useState<string>(resumes[0]?.id ?? "");
  const [built, setBuilt] = useState<BuiltResume | null>(null);
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState<{ key: string; error: string | null } | null>(null);
  const [label, setLabel] = useState(`${shortName(initialTrack)} resume`);
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ id: string; label: string } | null>(null);
  const flip = useFlip(built);
  const key = `${track}|${base}|${nonce}`;
  const loading = result?.key !== key;
  const error = loading ? null : (result?.error ?? null);

  useEffect(() => {
    // Builds run in the browser so each track switch can animate the sheet; a newer request aborts the old one.
    const ctrl = new AbortController();
    api<{ built: BuiltResume }>("/api/builder", { json: { track, baseResumeId: base || null }, signal: ctrl.signal })
      .then((res) => {
        flip.snapshot();
        setBuilt(res.built);
        setResult({ key, error: null });
      })
      .catch((err: unknown) => {
        if (!isAbort(err)) setResult({ key, error: errorMessage(err) });
      });
    return () => ctrl.abort();
  }, [key, track, base, flip]);

  const chooseTrack = (t: TrackId) => {
    if (t === track) return;
    setTrack(t);
    setSaved(null);
    setLabel(`${shortName(t)} resume`);
  };

  const download = async () => {
    setDownloading(true);
    try {
      const { blob, filename } = await apiBlob("/api/builder/pdf", { json: { track, baseResumeId: base || null } });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename ?? `resume-${track}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("PDF downloaded. Single column, standard headings, no source tags.");
    } catch (err) {
      toast(errorMessage(err), { type: "error", timeout: 9000 });
    } finally {
      setDownloading(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || !label.trim()) return;
    setSaving(true);
    try {
      const res = await api<{ id: string; label: string }>("/api/builder/save", { json: { track, baseResumeId: base || null, label: label.trim() } });
      setSaved(res);
      toast(`Saved as "${res.label}". It's in your versions on the dashboard.`, { action: { label: "Run a match", href: `/match/new?resume=${res.id}` } });
    } catch (err) {
      toast(errorMessage(err), { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const lines = built?.sections.flatMap((s) => s.lines) ?? [];
  const bySource = new Map<LineSource, number>();
  lines.forEach((l) => bySource.set(l.source, (bySource.get(l.source) ?? 0) + 1));
  const sourced = lines.filter((l) => l.source !== "BLANK").length;
  const unlinked = PROFILE_KINDS.filter((k) => !linked.includes(k));

  return (
    <>
      <TrackPicker value={track} onChange={chooseTrack} />
      <div className="build-bar">
        <div className="field">
          <label htmlFor="base">Start from</label>
          <select id="base" value={base} onChange={(e) => setBase(e.target.value)}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
            <option value="">No resume, only my profiles</option>
          </select>
        </div>
        <p className="muted small head-note">We reorder your real content for this track. We never add anything you haven&apos;t given us.</p>
      </div>

      <div className="build-grid">
        <div>
          {error ? (
            <ErrorCard title="We couldn't build this resume" actions={<Button onClick={() => setNonce((n) => n + 1)}>Try again</Button>}>
              {error}
            </ErrorCard>
          ) : built ? (
            <BuiltSheet built={built} flip={flip} busy={loading} />
          ) : (
            <div aria-busy="true">
              <CardSkeleton lines={10} />
            </div>
          )}
          <p className="cap">Single column, standard headings, no tables or icons. Tags in the margin show where each line came from and aren&apos;t printed.</p>
        </div>

        <aside className="card pad build-side" aria-labelledby="bsH">
          <h2 className="h3" id="bsH">
            Before you download
          </h2>
          <dl className="build-stats">
            <div>
              <dt>Lines on the page</dt>
              <dd>{lines.length}</dd>
            </div>
            <div>
              <dt>Lines with a source</dt>
              <dd>
                {sourced} / {lines.length}
              </dd>
            </div>
            <div className={built?.blanks ? "pen-text" : undefined}>
              <dt>Blanks only you can fill</dt>
              <dd>{built?.blanks ?? 0}</dd>
            </div>
            <div>
              <dt>Left out</dt>
              <dd>{built?.leftOut ?? 0}</dd>
            </div>
          </dl>
          {built?.gap && <p className="note-box gap-note">{built.gap}</p>}
          <div className="build-actions">
            <Button block pending={downloading} disabled={!built || loading || !built.sections.length} onClick={download}>
              Download PDF
            </Button>
            <form className="build-actions" onSubmit={save} noValidate>
              <div className="field">
                <label htmlFor="b-label">Version name</label>
                <input id="b-label" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} />
              </div>
              <Button type="submit" variant="ghost" block pending={saving} disabled={!built || loading || !built.sections.length || !label.trim()}>
                Save as new version
              </Button>
            </form>
            {saved ? (
              <Link className="btn btn-block" href={`/match/new?resume=${saved.id}`}>
                Run a match with &quot;{saved.label}&quot;
              </Link>
            ) : (
              <p className="muted small">Save it to run a match against a JD.</p>
            )}
          </div>
          <h3 className="label-h mt">Sources</h3>
          <ul className="src-legend">
            {[...bySource].map(([src, n]) => (
              <li key={src}>
                <SourceTag source={src} />
                <span className="muted">{n === 1 ? "1 line" : `${n} lines`}</span>
              </li>
            ))}
            {unlinked.map((k) => (
              <li key={k}>
                <span className="muted">{SOURCE_LABEL[k]}: not linked</span>
                <Link className="link small" href="/profiles">
                  Link
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  );
}
