import type { ParsedResume, SectionKind } from "./types";

export interface Chunk {
  /** Global line position across all sections; the bullet improver uses it to replace a line. */
  position: number;
  section: SectionKind;
  text: string;
}

/** One chunk per resume line, in reading order. These get embedded for semantic matching. */
export function resumeChunks(parsed: ParsedResume): Chunk[] {
  const out: Chunk[] = [];
  let position = 0;
  for (const section of parsed.sections) {
    for (const line of section.lines) {
      out.push({ position, section: section.kind, text: line.text });
      position++;
    }
  }
  return out;
}

/** Returns a copy of the resume with the lines at the given positions replaced. */
export function replaceLines(parsed: ParsedResume, replacements: ReadonlyMap<number, string>): ParsedResume {
  let position = 0;
  return {
    ...parsed,
    sections: parsed.sections.map((s) => ({
      ...s,
      lines: s.lines.map((l) => {
        const next = replacements.get(position++);
        return next === undefined ? l : { ...l, text: next };
      }),
    })),
  };
}

/** Plain text in a standard single-column order, used when a revised resume is saved. */
export function renderPlainText(parsed: ParsedResume): string {
  const c = parsed.contact;
  const contactLine = [c.email, c.phone, c.linkedin, c.github, c.website].filter(Boolean).join(" | ");
  const blocks = [c.name ?? "", contactLine].filter(Boolean);
  for (const s of parsed.sections) {
    blocks.push("", s.heading.toUpperCase(), ...s.lines.map((l) => (l.bullet ? `• ${l.text}` : l.text)));
  }
  return blocks.join("\n");
}
