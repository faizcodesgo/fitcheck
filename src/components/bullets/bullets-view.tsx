"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/client/api";
import { Button } from "@/components/ui/button";
import { PenIcon } from "@/components/ui/icons";
import { CardSkeleton } from "@/components/ui/skeletons";
import { EmptySheetArt, EmptyState, ErrorCard } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { BulletCard, type Decision, type SuggestionView } from "./bullet-card";

interface Props {
  matchId: string;
  resumeLabel: string;
  initial: SuggestionView[];
}

const WAIT = ["Picking the bullets under Experience and Projects…", "Asking for rewrites that use the JD's words…", "Checking every rewrite adds no new skill or number…", "Free-tier AI can take up to 30 seconds…"];

export function BulletsView({ matchId, resumeLabel, initial }: Props) {
  const toast = useToast();
  const [items, setItems] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [label, setLabel] = useState(`${resumeLabel} (rewrites)`.slice(0, 60));
  const [saving, setSaving] = useState(false);
  const [savedAs, setSavedAs] = useState<{ id: string; label: string } | null>(null);
  const decided = items.filter((s) => s.status !== "PENDING").length;
  const accepted = items.filter((s) => s.status === "ACCEPTED").length;

  useEffect(() => {
    if (!generating) return;
    const t = setInterval(() => setWait((w) => Math.min(w + 1, WAIT.length - 1)), 4000);
    return () => clearInterval(t);
  }, [generating]);

  const generate = async () => {
    setGenerating(true);
    setGenError(null);
    setWait(0);
    try {
      const res = await api<{ count: number; notice: string | null; suggestions: SuggestionView[] }>(`/api/matches/${matchId}/bullets`, { method: "POST" });
      setItems(res.suggestions);
      if (res.notice) toast(res.notice, { type: "info", timeout: 8000 });
      toast(res.count ? `${res.count} rewrites ready. Fill the blanks with your real numbers.` : "Your bullets are already strong. Nothing to rewrite.");
    } catch (err) {
      setGenError(errorMessage(err));
      toast("No rewrites this time. Nothing was changed.", { type: "error" });
    } finally {
      setGenerating(false);
    }
  };

  const decide = async (id: string, decision: Decision, values: string[]): Promise<boolean> => {
    setBusyId(id);
    try {
      const res = await api<{ finalText: string | null }>(`/api/suggestions/${id}`, { method: "PATCH", json: { decision, values } });
      setItems((list) => list.map((s) => (s.id === id ? { ...s, status: decision, finalText: res.finalText } : s)));
      if (decision === "ACCEPTED") toast("Rewrite accepted. Save a new version when you're done.");
      return true;
    } catch (err) {
      toast(errorMessage(err), { type: "error" });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || !accepted || !label.trim()) return;
    setSaving(true);
    try {
      const res = await api<{ id: string; label: string }>(`/api/matches/${matchId}/revision`, { json: { label: label.trim() } });
      setSavedAs(res);
      toast(`Saved as "${res.label}". The original version is unchanged.`, { action: { label: "Open it", href: `/resumes/${res.id}` } });
    } catch (err) {
      toast(errorMessage(err), { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="rule-note" style={{ marginBottom: 24 }}>
        <PenIcon />
        <p>
          <strong>Rewrites never add skills or numbers you didn&apos;t write.</strong> Every suggestion is checked against your original bullet. Boxes like <span className="ph-demo">[X%]</span> are numbers only you know: fill them in, or keep the original. Swipe a card right to accept, left to keep the original.
        </p>
      </div>

      {generating ? (
        <div aria-busy="true" aria-live="polite">
          <p className="sk-status">{WAIT[wait]}</p>
          <div className="bullet-list mt">
            <CardSkeleton lines={4} />
            <CardSkeleton lines={4} />
            <CardSkeleton lines={3} />
          </div>
        </div>
      ) : items.length === 0 ? (
        genError ? (
          <ErrorCard title="We couldn't suggest rewrites" actions={<Button onClick={generate}>Try again</Button>}>
            {genError}
          </ErrorCard>
        ) : (
          <EmptyState art={<EmptySheetArt />} title="No suggestions yet" actions={<Button onClick={generate}>Suggest rewrites</Button>}>
            <p>We take the bullets under Experience and Projects and suggest a stronger version of each, using this JD&apos;s wording where it honestly fits. Takes 10 to 30 seconds.</p>
          </EmptyState>
        )
      ) : (
        <>
          <div className="sec-head">
            <p className="progress-pill mono" aria-live="polite">
              {decided} of {items.length} reviewed
            </p>
          </div>
          <ol className="bullet-list">
            {items.map((s, i) => (
              <BulletCard
                key={s.id}
                index={i}
                s={s}
                busy={busyId === s.id}
                onDecide={(d, v) => decide(s.id, d, v)}
                onBlanksMissing={(n) => toast(`Fill in ${n === 1 ? "the highlighted box" : `the ${n} highlighted boxes`} with your real numbers first. We won't guess them.`, { type: "error" })}
              />
            ))}
          </ol>
          <form className="card pad save-rev" onSubmit={save} noValidate>
            <div className="field">
              <label htmlFor="rev-label">Save accepted rewrites as a new version</label>
              <input id="rev-label" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} />
            </div>
            <Button type="submit" pending={saving} disabled={!accepted || !label.trim()}>
              {accepted ? `Save with ${accepted} rewrite${accepted === 1 ? "" : "s"}` : "Accept a rewrite first"}
            </Button>
            {savedAs && (
              <p className="small" style={{ flexBasis: "100%" }}>
                Saved as <Link className="link" href={`/resumes/${savedAs.id}`}>{savedAs.label}</Link>.{" "}
                <Link className="link" href={`/match/new?resume=${savedAs.id}`}>
                  Run a match with it
                </Link>
              </p>
            )}
          </form>
        </>
      )}
    </>
  );
}
