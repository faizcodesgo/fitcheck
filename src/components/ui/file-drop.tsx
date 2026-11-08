"use client";

import { useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { cx } from "@/client/cx";
import { pop, scaleSpring, shake } from "@/client/spring";
import { FileUpIcon } from "./icons";

const MAX_BYTES = 5 * 1024 * 1024;

interface Props {
  /** Extensions without the dot, e.g. ["pdf", "docx"]. */
  accept: readonly string[];
  title: ReactNode;
  sub?: string;
  busy?: boolean;
  /** Error from the server, shown under the box. */
  error?: string | null;
  fileName?: string | null;
  small?: boolean;
  onFile: (file: File) => void;
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Checks the file in the browser first, so the obvious mistakes never cost an upload. */
function problemWith(file: File, accept: readonly string[]): string | null {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!accept.includes(ext)) {
    const want = accept.map((a) => a.toUpperCase()).join(" or ");
    return `That's a .${ext || "?"} file. FitCheck reads ${want}. Export it as ${accept[0]!.toUpperCase()} and try again.`;
  }
  if (file.size > MAX_BYTES) return `That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is 5 MB. Use "Save as PDF" instead of printing to PDF.`;
  if (file.size === 0) return "That file is empty.";
  return null;
}

export function FileDrop({ accept, title, sub, busy, error, fileName, small, onFile }: Props) {
  const id = useId();
  const ref = useRef<HTMLLabelElement>(null);
  const [over, setOver] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const shown = localErr ?? error ?? null;

  const take = (file: File | undefined) => {
    if (!file || busy) return;
    const problem = problemWith(file, accept);
    setLocalErr(problem);
    if (problem) {
      if (ref.current) shake(ref.current);
      return;
    }
    if (ref.current) pop(ref.current, 0.97);
    onFile(file);
  };

  const enter = (e: DragEvent) => {
    e.preventDefault();
    if (!over && ref.current) scaleSpring(ref.current).to(1.02);
    setOver(true);
  };
  const leave = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (ref.current) scaleSpring(ref.current).to(1, { velocity: [-1] });
  };

  return (
    <>
      <label
        ref={ref}
        htmlFor={id}
        className={cx("drop", small && "drop-sm", over && "is-over", fileName && !shown && "has-file", shown && "is-bad", busy && "is-busy")}
        onDragEnter={enter}
        onDragOver={enter}
        onDragLeave={leave}
        onDrop={(e) => {
          leave(e);
          take(e.dataTransfer.files[0]);
        }}
      >
        <input
          id={id}
          type="file"
          className="sr-only"
          accept={accept.map((a) => `.${a},${MIME[a] ?? ""}`).join(",")}
          disabled={busy}
          aria-describedby={`${id}-sub ${id}-err`}
          aria-invalid={shown ? true : undefined}
          onChange={(e) => {
            take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {!small && <FileUpIcon />}
        <span className="drop-title">{busy ? "Reading your file…" : title}</span>
        {sub && (
          <span className="drop-sub" id={`${id}-sub`}>
            {sub}
          </span>
        )}
      </label>
      <p className="err" id={`${id}-err`} role="alert">
        {shown}
      </p>
    </>
  );
}
