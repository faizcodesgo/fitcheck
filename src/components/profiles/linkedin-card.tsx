"use client";

import { shortDate } from "@/client/format";
import { FileDrop } from "@/components/ui/file-drop";
import type { SourceError, SourceView } from "./types";

interface Props {
  source: SourceView | undefined;
  pending: boolean;
  error: SourceError | null;
  onFile: (file: File) => void;
  onRemove: () => void;
}

export function LinkedinCard({ source, pending, error, onFile, onRemove }: Props) {
  return (
    <section className="card src" aria-labelledby="src-li-h">
      <div className="src-head">
        <span className="src-badge mono" aria-hidden="true">
          IN
        </span>
        <h2 className="h3" id="src-li-h">
          LinkedIn, via PDF
        </h2>
        {pending ? <span className="pill">Reading…</span> : error ? <span className="pill bad">Failed</span> : source && <span className="pill ok">Imported {shortDate(source.fetchedAt)}</span>}
      </div>
      <p className="small muted" style={{ marginTop: 8 }}>
        LinkedIn has no public API for this and doesn&apos;t allow scraping, so we use the PDF LinkedIn makes for you. It takes 20 seconds:
      </p>
      <ol className="howto">
        <li>
          <span className="mono">1</span>
          <span>Open your LinkedIn profile.</span>
        </li>
        <li>
          <span className="mono">2</span>
          <span>
            Tap <strong>More</strong> (or <strong>Resources</strong> on desktop).
          </span>
        </li>
        <li>
          <span className="mono">3</span>
          <span>
            Choose <strong>Save to PDF</strong>, then upload it here.
          </span>
        </li>
      </ol>
      <FileDrop
        accept={["pdf"]}
        small
        busy={pending}
        error={error?.message ?? null}
        fileName={source ? "LinkedIn PDF" : null}
        title={
          source ? (
            <>
              LinkedIn PDF imported · <u>upload a newer one</u>
            </>
          ) : (
            <>
              Upload LinkedIn PDF, or <u>choose a file</u>
            </>
          )
        }
        onFile={onFile}
      />
      {source && !pending && (
        <div className="src-foot">
          <button className="link small" type="button" onClick={onRemove}>
            Remove
          </button>
        </div>
      )}
    </section>
  );
}
