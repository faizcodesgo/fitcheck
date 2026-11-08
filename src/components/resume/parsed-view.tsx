import { SECTION_LABEL, type ParsedResume } from "@/lib/resume/types";

/** The resume as the parser saw it, so the student can check nothing was misread. */
export function ParsedView({ parsed }: { parsed: ParsedResume }) {
  const c = parsed.contact;
  const contact = [c.email, c.phone, c.linkedin, c.github, c.website].filter((v): v is string => Boolean(v));
  return (
    <dl className="parsed">
      <div className={contact.length ? undefined : "warn-row"}>
        <dt>
          Contact
          {!contact.length && <span className="pen-text small">nothing found</span>}
        </dt>
        <dd className="contact-list">
          {c.name && <strong>{c.name}</strong>}
          {contact.map((v) => (
            <span key={v} className="mono small">
              {v}
            </span>
          ))}
          {!c.name && !contact.length && <span className="muted">Add your email and phone at the top of the resume.</span>}
        </dd>
      </div>
      {parsed.sections.map((s, i) => {
        const renamed = s.heading.trim().toLowerCase() !== SECTION_LABEL[s.kind].toLowerCase();
        return (
          <div key={`${s.kind}-${i}`} className={renamed || s.kind === "OTHER" ? "warn-row" : undefined}>
            <dt>
              {SECTION_LABEL[s.kind]}
              {renamed && <span className="pen-text small">found under &quot;{s.heading}&quot;</span>}
              <span className="mono small muted">{s.lines.length} lines</span>
            </dt>
            <dd>
              <ul className="plain">
                {s.lines.map((l, j) => (
                  <li key={j} className={l.bullet ? "b" : undefined}>
                    {l.text}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        );
      })}
      {parsed.unknownHeadings.length > 0 && (
        <div className="warn-row">
          <dt>
            Headings we didn&apos;t know
            <span className="pen-text small">may be skipped by an ATS</span>
          </dt>
          <dd className="chips">
            {parsed.unknownHeadings.map((h) => (
              <span key={h} className="chip missed">
                {h}
              </span>
            ))}
          </dd>
        </div>
      )}
    </dl>
  );
}
