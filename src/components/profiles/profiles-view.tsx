"use client";

import { useState } from "react";
import { api, ApiError, errorMessage } from "@/client/api";
import { useToast } from "@/components/ui/toast";
import { SOURCE_LABEL, type ProfileItem, type ProfileKind } from "@/lib/profiles/types";
import { FoundPanel } from "./found-panel";
import { LinkedinCard } from "./linkedin-card";
import { SourceCard } from "./source-card";
import type { SourceError, SourceView } from "./types";

type Sources = Partial<Record<ProfileKind, SourceView>>;

const HANDLE = /^[A-Za-z0-9_.-]{1,40}$/;

function handleProblem(site: string) {
  return (v: string) => {
    if (!v) return `Enter your ${site} username.`;
    if (v.includes("/")) return "Just the username, not the full link.";
    if (!HANDLE.test(v)) return "Usernames only have letters, numbers, dots, dashes and underscores.";
    return null;
  };
}

function portfolioProblem(v: string) {
  if (v.length < 4) return "Paste your portfolio's address.";
  if (/\s/.test(v) || !/\.[a-z]{2,}/i.test(v)) return "That isn't a full web address, like https://yourname.dev";
  return null;
}

function toError(err: unknown): SourceError {
  if (err instanceof ApiError && err.status === 404) return { kind: "notfound", message: err.message };
  if (err instanceof ApiError && err.status === 429) {
    const mins = (err.details as { retryInMinutes?: unknown } | undefined)?.retryInMinutes;
    return { kind: "rate", message: err.message, retryAt: Date.now() + (typeof mins === "number" ? mins : 60) * 60_000 };
  }
  return { kind: "other", message: errorMessage(err) };
}

interface Imported {
  kind: ProfileKind;
  handle: string;
  items: ProfileItem[];
}

export function ProfilesView({ initial }: { initial: SourceView[] }) {
  const toast = useToast();
  const [sources, setSources] = useState<Sources>(() => Object.fromEntries(initial.map((s) => [s.kind, s])));
  const [pending, setPending] = useState<ProfileKind[]>([]);
  const [errors, setErrors] = useState<Partial<Record<ProfileKind, SourceError>>>({});
  const [fresh, setFresh] = useState<ProfileKind | null>(null);

  const run = async (kind: ProfileKind, call: () => Promise<Imported>) => {
    setPending((p) => [...p, kind]);
    setErrors((e) => ({ ...e, [kind]: undefined }));
    try {
      const res = await call();
      setSources((s) => ({ ...s, [kind]: { kind, handle: res.handle, items: res.items, fetchedAt: new Date().toISOString() } }));
      setFresh(kind);
      const on = res.items.filter((i) => i.include).length;
      toast(`${SOURCE_LABEL[kind]} imported: ${res.items.length} items, ${on} ticked. Untick anything you don't want on a resume.`);
    } catch (err) {
      setErrors((e) => ({ ...e, [kind]: toError(err) }));
      toast(`${SOURCE_LABEL[kind]} import didn't work. Details are on the card.`, { type: "error" });
    } finally {
      setPending((p) => p.filter((k) => k !== kind));
    }
  };

  const importHandle = (kind: Exclude<ProfileKind, "LINKEDIN_PDF">) => (handle: string) => run(kind, () => api<Imported>("/api/profiles", { json: { kind, handle } }));

  const importLinkedin = (file: File) => {
    const form = new FormData();
    form.set("file", file);
    return run("LINKEDIN_PDF", () => api<Imported>("/api/profiles/linkedin", { form }));
  };

  const remove = async (kind: ProfileKind) => {
    const before = sources[kind];
    setSources((s) => ({ ...s, [kind]: undefined }));
    try {
      await api(`/api/profiles/${kind}`, { method: "DELETE" });
      toast(`${SOURCE_LABEL[kind]} removed. Its items won't appear on built resumes.`);
    } catch (err) {
      setSources((s) => ({ ...s, [kind]: before }));
      toast(errorMessage(err), { type: "error" });
    }
  };

  const setInclude = (kind: ProfileKind, itemId: string, include: boolean) =>
    setSources((s) => {
      const src = s[kind];
      if (!src) return s;
      return { ...s, [kind]: { ...src, items: src.items.map((i) => (i.id === itemId ? { ...i, include } : i)) } };
    });

  const toggle = async (kind: ProfileKind, itemId: string, include: boolean) => {
    setInclude(kind, itemId, include);
    try {
      await api("/api/profiles/items", { method: "PATCH", json: { kind, itemId, include } });
    } catch (err) {
      setInclude(kind, itemId, !include);
      toast(errorMessage(err), { type: "error" });
    }
  };

  const card = (kind: Exclude<ProfileKind, "LINKEDIN_PDF">) => ({
    source: sources[kind],
    pending: pending.includes(kind),
    error: errors[kind] ?? null,
    onImport: importHandle(kind),
    onRemove: () => void remove(kind),
  });

  return (
    <div className="prof-grid">
      <div className="sources">
        <SourceCard code="GH" title="GitHub" label="GitHub username" prefix="github.com/" validate={handleProblem("GitHub")} {...card("GITHUB")} />
        <SourceCard code="LC" title="LeetCode" label="LeetCode username" prefix="leetcode.com/u/" validate={handleProblem("LeetCode")} {...card("LEETCODE")} />
        <SourceCard
          code="CF"
          title="Codeforces"
          label="Codeforces handle"
          prefix="codeforces.com/profile/"
          validate={handleProblem("Codeforces")}
          note="CodeChef isn't supported: it has no public API, so add your CodeChef rating to your resume by hand."
          {...card("CODEFORCES")}
        />
        <SourceCard code="WEB" title="Portfolio site" label="Portfolio link" type="url" placeholder="https://yourname.dev" validate={portfolioProblem} {...card("PORTFOLIO")} />
        <LinkedinCard source={sources.LINKEDIN_PDF} pending={pending.includes("LINKEDIN_PDF")} error={errors.LINKEDIN_PDF ?? null} onFile={(f) => void importLinkedin(f)} onRemove={() => void remove("LINKEDIN_PDF")} />
      </div>
      <FoundPanel sources={sources} pending={pending} fresh={fresh} onToggle={(k, id, inc) => void toggle(k, id, inc)} />
    </div>
  );
}
