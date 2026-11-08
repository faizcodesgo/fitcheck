"use client";

import { Fragment } from "react";
import { cx } from "@/client/cx";
import type { FlipGroup } from "@/client/flip";
import type { BuiltResume, LineSource } from "@/lib/builder/assemble";
import { SOURCE_LABEL } from "@/lib/profiles/types";
import { SECTION_LABEL } from "@/lib/resume/types";

/** Same pattern as PLACEHOLDER in lib/bullets/fabrication; blanks print in pen until filled. */
const BLANK = /(\[[^\]\n]{1,40}\])/;

function WithBlanks({ text }: { text: string }) {
  return (
    <>
      {text
        .split(BLANK)
        .filter(Boolean)
        .map((t, i) =>
          BLANK.test(t) ? (
            <span key={i} className="ph-demo">
              {t}
            </span>
          ) : (
            <Fragment key={i}>{t}</Fragment>
          ),
        )}
    </>
  );
}

export function SourceTag({ source }: { source: LineSource }) {
  return <span className={cx("src-tag", source === "RESUME" && "resume", source === "BLANK" && "blank")}>{SOURCE_LABEL[source]}</span>;
}

/** The generated resume on paper, with each line's source in the margin and the track's reasons in pen. */
export function BuiltSheet({ built, flip, busy }: { built: BuiltResume; flip: FlipGroup; busy: boolean }) {
  const c = built.contact;
  const contact = [c.email, c.phone, c.linkedin, c.github, c.website].filter(Boolean).join(" · ");
  return (
    <article className={cx("paper build-sheet", busy && "is-busy")} aria-label="Generated resume preview" aria-busy={busy || undefined}>
      <header>
        <div className="bl">
          <p className="r-name">{c.name ?? "Your name"}</p>
          <span />
        </div>
        <div className="bl">
          <p className="r-contact">{contact || "No contact details yet: base this on an uploaded resume to fill them in."}</p>
          <span className="bl-m">{contact && <SourceTag source="RESUME" />}</span>
        </div>
      </header>
      {built.sections.map((s) => (
        <section key={s.kind} ref={flip.ref(s.kind)} className="r-sec" aria-labelledby={`rs-${s.kind}`}>
          <h3 className="r-h" id={`rs-${s.kind}`}>
            {s.heading}
          </h3>
          {s.why && <p className="r-why">Why here: {s.why}</p>}
          {s.lines.map((l, i) => (
            <div key={i} className="bl">
              <p className={l.bullet ? "bul" : undefined}>
                <WithBlanks text={l.text} />
              </p>
              <span className="bl-m">
                <SourceTag source={l.source} />
              </span>
            </div>
          ))}
        </section>
      ))}
      {built.sections.length === 0 && <p className="muted small mt">Nothing to put on the page yet. Upload a resume or connect a profile, then pick a track again.</p>}
      {built.skipped.length > 0 && <p className="r-skip">Skipped, nothing sourced yet: {built.skipped.map((k) => SECTION_LABEL[k]).join(", ")}.</p>}
    </article>
  );
}
