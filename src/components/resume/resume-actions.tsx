"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/client/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function ResumeActions({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(label);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const rename = async (e: FormEvent) => {
    e.preventDefault();
    const next = name.trim();
    if (!next) return setErr("Give this version a name.");
    if (next === label || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await api(`/api/resumes/${id}`, { method: "PATCH", json: { label: next } });
      toast(`Renamed to "${next}".`);
      router.refresh();
    } catch (error) {
      setErr(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirming) return setConfirming(true);
    setDeleting(true);
    try {
      await api(`/api/resumes/${id}`, { method: "DELETE" });
      toast(`"${label}" deleted, with its matches.`);
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast(errorMessage(error), { type: "error" });
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <div className="card pad">
      <h2 className="h3">This version</h2>
      <form className="rename" onSubmit={rename} noValidate>
        <div className="field">
          <label htmlFor="rename">Name</label>
          <input id="rename" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={err ? true : undefined} aria-describedby="rename-err" />
        </div>
        <Button type="submit" variant="ghost" pending={saving} disabled={name.trim() === label}>
          Rename
        </Button>
      </form>
      <p className="err" id="rename-err" role="alert">
        {err}
      </p>
      <div className="row-gap">
        <Button variant="pen" pending={deleting} onClick={remove} onBlur={() => !deleting && setConfirming(false)}>
          {confirming ? "Click again to delete" : "Delete this version"}
        </Button>
      </div>
      {confirming && <p className="muted small" style={{ marginTop: 8 }}>Its matches and bullet suggestions go too. Other versions stay.</p>}
    </div>
  );
}
