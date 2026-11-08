"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { shortDate } from "@/client/format";
import { shake } from "@/client/spring";
import { useNow } from "@/client/use-now";
import { Button } from "@/components/ui/button";
import type { SourceError, SourceView } from "./types";

interface Props {
  code: string;
  title: string;
  label: string;
  prefix?: string;
  placeholder?: string;
  type?: "text" | "url";
  source: SourceView | undefined;
  pending: boolean;
  error: SourceError | null;
  note?: ReactNode;
  validate: (value: string) => string | null;
  onImport: (value: string) => void;
  onRemove: () => void;
}

/** One importable source: a handle or link, its status and its error states. */
export function SourceCard({ code, title, label, prefix, placeholder, type = "text", source, pending, error, note, validate, onImport, onRemove }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState(source?.handle ?? "");
  const [localErr, setLocalErr] = useState<string | null>(null);
  const now = useNow();
  const id = `src-${code.toLowerCase()}`;
  const waitMin = error?.kind === "rate" && now ? Math.max(0, Math.ceil((error.retryAt - now) / 60_000)) : 0;
  const invalid = Boolean(localErr) || error?.kind === "notfound";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pending || waitMin > 0) return;
    const problem = validate(value.trim());
    setLocalErr(problem);
    if (problem) {
      if (formRef.current) shake(formRef.current);
      return;
    }
    onImport(value.trim());
  };

  const input = (
    <input
      id={id}
      type={type}
      inputMode={type === "url" ? "url" : undefined}
      value={value}
      placeholder={placeholder}
      autoComplete="off"
      spellCheck={false}
      aria-invalid={invalid || undefined}
      aria-describedby={`${id}-err`}
      onChange={(e) => {
        setValue(e.target.value);
        setLocalErr(null);
      }}
    />
  );

  return (
    <form ref={formRef} className="card src" noValidate onSubmit={submit}>
      <div className="src-head">
        <span className="src-badge mono" aria-hidden="true">
          {code}
        </span>
        <h2 className="h3">{title}</h2>
        {pending ? <span className="pill">Importing…</span> : error ? <span className="pill bad">{error.kind === "rate" ? "Rate limited" : error.kind === "notfound" ? "Not found" : "Failed"}</span> : source && <span className="pill ok">Imported {shortDate(source.fetchedAt)}</span>}
      </div>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        {prefix ? (
          <div className="affix">
            <span className="mono" aria-hidden="true">
              {prefix}
            </span>
            {input}
          </div>
        ) : (
          input
        )}
        <p className="err" id={`${id}-err`} role="alert">
          {localErr}
        </p>
      </div>
      {error && (
        <div className="src-state note-box" role="alert">
          {error.message}
          {error.kind === "rate" && (
            <div className="row-gap">
              <Button size="sm" disabled={waitMin > 0} type="submit">
                {waitMin > 0 ? `Retry in about ${waitMin} min` : "Retry now"}
              </Button>
            </div>
          )}
        </div>
      )}
      {note && <p className="muted small" style={{ marginTop: 8 }}>{note}</p>}
      <div className="src-foot">
        <Button size="sm" type="submit" pending={pending} disabled={waitMin > 0}>
          {source ? "Re-import" : "Import"}
        </Button>
        {source && !pending && (
          <button className="link small" type="button" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}
