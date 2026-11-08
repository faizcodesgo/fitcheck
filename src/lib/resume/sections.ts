import type { ContactInfo, ParsedResume, ResumeLine, ResumeSection, SectionKind } from "./types";

/** Heading spellings recruiters' ATS tools recognise, mapped to our section kinds. */
const HEADINGS: Record<SectionKind, string[]> = {
  SUMMARY: ["summary", "professional summary", "profile", "objective", "career objective", "about me", "about"],
  EDUCATION: ["education", "academic background", "academics", "academic details", "educational qualifications", "qualifications", "scholastic achievements"],
  EXPERIENCE: [
    "experience",
    "work experience",
    "professional experience",
    "internships",
    "internship",
    "internship experience",
    "employment",
    "employment history",
    "work history",
  ],
  PROJECTS: ["projects", "academic projects", "personal projects", "key projects", "project work", "technical projects", "major projects"],
  SKILLS: ["skills", "technical skills", "skills and tools", "skills & tools", "core skills", "technologies", "tech stack", "top skills", "key skills", "skill set", "skillset"],
  ACHIEVEMENTS: [
    "achievements",
    "awards",
    "honors",
    "honours",
    "accomplishments",
    "honors-awards",
    "awards and achievements",
    "achievements and awards",
    "positions of responsibility",
    "leadership",
    "extracurricular activities",
    "extra-curricular activities",
    "co-curricular activities",
  ],
  CERTIFICATIONS: ["certifications", "certificates", "courses", "licenses & certifications", "licenses and certifications", "relevant coursework", "coursework"],
  OTHER: ["languages", "interests", "hobbies", "publications", "volunteering", "references"],
};

const HEADING_INDEX = new Map<string, SectionKind>(
  (Object.entries(HEADINGS) as [SectionKind, string[]][]).flatMap(([kind, names]) => names.map((n) => [n, kind] as const)),
);

const BULLET = /^\s*(?:[•●▪◦‣∙·○■□➢➤►▶✓✔\-–—*]|\d{1,2}[.)])\s+/u;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
// Indian mobile numbers (+91, 10 digits) and general international formats.
const PHONE = /\+?\(?\d[\d\s()-]{8,16}\d/;
const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+\/?/i;
const GITHUB = /(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+\/?/i;
const WEBSITE = /(?:https?:\/\/)?(?:www\.)?[\w-]+\.(?:dev|me|io|in|com|app|xyz|site|tech)(?:\/[\w./-]*)?/i;

function headingKey(line: string): string {
  return line
    .toLowerCase()
    .replace(/[:|_]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Returns the section a line starts, or null if it's body text. */
export function detectHeading(line: string): SectionKind | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 48 || BULLET.test(trimmed)) return null;
  return HEADING_INDEX.get(headingKey(trimmed)) ?? null;
}

/** An unmapped line that still looks like a heading: short, few words, all caps or Title Case, no full stop. */
function looksLikeHeading(line: string): boolean {
  const t = line.trim();
  if (t.length < 3 || t.length > 32 || /[.,@\d]/.test(t) || BULLET.test(t)) return false;
  const words = t.split(/\s+/);
  if (words.length > 4) return false;
  return t === t.toUpperCase() && /[A-Z]/.test(t);
}

function cleanLine(raw: string): string {
  return raw.replace(/ /g, " ").replace(/[\t ]+/g, " ").trim();
}

/**
 * PDF extraction breaks one bullet across several lines. A line that doesn't start a new bullet
 * and follows an unfinished line is glued back on.
 */
function mergeWrapped(lines: string[]): ResumeLine[] {
  const out: ResumeLine[] = [];
  for (const raw of lines) {
    const isBullet = BULLET.test(raw);
    const text = raw.replace(BULLET, "").trim();
    if (!text) continue;
    const prev = out[out.length - 1];
    const continues = prev && !isBullet && prev.bullet && /^[a-z(&,]/.test(text) && !/[.!?]$/.test(prev.text);
    if (continues) prev.text = `${prev.text} ${text}`;
    else out.push({ text, bullet: isBullet });
  }
  return out;
}

function findFirst(text: string, re: RegExp): string | null {
  return text.match(re)?.[0]?.trim() ?? null;
}

function findPhone(text: string): string | null {
  for (const m of text.matchAll(new RegExp(PHONE, "g"))) {
    const digits = m[0].replace(/\D/g, "");
    // Years ("2023 - 2027") and CGPA lines aren't phone numbers.
    if (digits.length >= 10 && digits.length <= 13 && !/^(19|20)\d{2}\D+(19|20)\d{2}$/.test(m[0].trim())) return m[0].trim();
  }
  return null;
}

export function extractContact(headerLines: string[], fullText: string): ContactInfo {
  const firstTextLine = headerLines.find((l) => /[A-Za-z]/.test(l) && !EMAIL.test(l) && !/linkedin|github|http/i.test(l) && l.length <= 48);
  const linkedin = findFirst(fullText, LINKEDIN);
  const github = findFirst(fullText, GITHUB);
  const header = headerLines.join(" ");
  const website = [...header.matchAll(new RegExp(WEBSITE, "gi"))]
    .map((m) => m[0])
    .find((u) => !/linkedin|github|gmail|yahoo|outlook|hotmail/i.test(u)) ?? null;
  return {
    name: firstTextLine ? firstTextLine.replace(/\s*[|·•,].*$/, "").trim() || null : null,
    email: findFirst(fullText, EMAIL),
    phone: findPhone(header) ?? findPhone(fullText),
    linkedin,
    github,
    website,
  };
}

/** Splits extracted resume text into contact info and standard sections. Pure and deterministic. */
export function parseResumeSections(text: string): ParsedResume {
  const lines = text.split(/\r?\n/).map(cleanLine).filter(Boolean);
  const sections: ResumeSection[] = [];
  const unknownHeadings: string[] = [];
  const header: string[] = [];
  let current: { kind: SectionKind; heading: string; raw: string[] } | null = null;

  const flush = () => {
    if (current) sections.push({ kind: current.kind, heading: current.heading, lines: mergeWrapped(current.raw) });
  };

  for (const line of lines) {
    const kind = detectHeading(line);
    if (kind) {
      flush();
      current = { kind, heading: line.replace(/[:|]+$/, "").trim(), raw: [] };
      continue;
    }
    if (!current) {
      header.push(line);
      continue;
    }
    if (looksLikeHeading(line) && current.raw.length > 0) unknownHeadings.push(line);
    current.raw.push(line);
  }
  flush();

  // Two headings of the same kind (e.g. "Internships" and "Work Experience") read as one section.
  const merged: ResumeSection[] = [];
  for (const s of sections) {
    const existing = merged.find((m) => m.kind === s.kind && s.kind !== "OTHER");
    if (existing) existing.lines.push(...s.lines);
    else merged.push(s);
  }

  return { contact: extractContact(header.slice(0, 8), text), sections: merged, unknownHeadings };
}

export function sectionOf(parsed: ParsedResume, kind: SectionKind): ResumeSection | undefined {
  return parsed.sections.find((s) => s.kind === kind);
}

/** Bullet-like lines from experience and projects: the ones the bullet improver works on. */
export function improvableBullets(parsed: ParsedResume): { section: SectionKind; index: number; text: string }[] {
  const out: { section: SectionKind; index: number; text: string }[] = [];
  for (const s of parsed.sections) {
    if (s.kind !== "EXPERIENCE" && s.kind !== "PROJECTS" && s.kind !== "ACHIEVEMENTS") continue;
    s.lines.forEach((l, index) => {
      if (l.bullet && l.text.split(/\s+/).length >= 5) out.push({ section: s.kind, index, text: l.text });
    });
  }
  return out;
}

export function resumePlainText(parsed: ParsedResume): string {
  return parsed.sections.flatMap((s) => [s.heading, ...s.lines.map((l) => l.text)]).join("\n");
}
