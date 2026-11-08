import { PLACEHOLDER } from "@/lib/bullets/fabrication";
import type { ProfileItem, ProfileKind } from "@/lib/profiles/types";
import { SECTION_LABEL, type ContactInfo, type ParsedResume, type SectionKind } from "@/lib/resume/types";
import { skillLabel } from "@/lib/skills/dictionary";
import { findSkills, tidy } from "@/lib/skills/normalise";
import type { Track } from "./tracks";

export type LineSource = ProfileKind | "RESUME" | "BLANK";

export interface BuiltLine {
  text: string;
  source: LineSource;
  bullet: boolean;
}

export interface BuiltSection {
  kind: SectionKind;
  heading: string;
  why: string | null;
  lines: BuiltLine[];
}

export interface BuiltResume {
  trackId: Track["id"];
  contact: ContactInfo;
  sections: BuiltSection[];
  /** Sections the track wants that no source could fill. */
  skipped: SectionKind[];
  gap: string | null;
  blanks: number;
  /** Lines left out because the student unticked them or they didn't fit on one page. */
  leftOut: number;
}

export interface SourceSet {
  resume: ParsedResume | null;
  items: { kind: ProfileKind; item: ProfileItem }[];
}

/** One page for a student resume means caps per section. */
const MAX_LINES: Partial<Record<SectionKind, number>> = { PROJECTS: 12, ACHIEVEMENTS: 5, CERTIFICATIONS: 4, SUMMARY: 2, EXPERIENCE: 12 };

const EMPTY_CONTACT: ContactInfo = { name: null, email: null, phone: null, linkedin: null, github: null, website: null };

function relevance(text: string, focus: readonly string[]): number {
  const skills = findSkills(text);
  return focus.reduce((n, k, i) => n + (skills.has(k) ? focus.length - i : 0), 0);
}

function resumeLines(resume: ParsedResume | null, kind: SectionKind): BuiltLine[] {
  const section = resume?.sections.find((s) => s.kind === kind);
  return section ? section.lines.map((l) => ({ text: l.text, source: "RESUME" as const, bullet: l.bullet })) : [];
}

/** Profile items that repeat a resume line (same project name) are dropped; the resume wins. */
function isDuplicate(line: string, existing: readonly BuiltLine[]): boolean {
  const head = tidy(line.split(/[·:—-]/)[0] ?? "");
  if (head.length < 4) return false;
  return existing.some((e) => tidy(e.text).includes(head));
}

/** Skills line: only skills that some included source actually mentions, focus skills first. */
function skillsLine(sources: SourceSet, focus: readonly string[], fromResume: BuiltLine[]): BuiltLine[] {
  if (fromResume.length) return fromResume;
  const text = sources.items.map(({ item }) => [item.line, ...item.skills.map(skillLabel)].join(" ")).join("\n");
  const keys = [...findSkills(text)];
  if (keys.length === 0) return [];
  const ordered = [...keys.filter((k) => focus.includes(k)).sort((a, b) => focus.indexOf(a) - focus.indexOf(b)), ...keys.filter((k) => !focus.includes(k))];
  const source = sources.items.find(({ item }) => item.section === "SKILLS")?.kind ?? sources.items[0]!.kind;
  return [{ text: ordered.slice(0, 18).map(skillLabel).join(", "), source, bullet: false }];
}

function contactFrom(sources: SourceSet): ContactInfo {
  const base = sources.resume?.contact ?? EMPTY_CONTACT;
  const gh = sources.items.find((s) => s.kind === "GITHUB");
  const li = sources.items.find((s) => s.kind === "LINKEDIN_PDF" && s.item.section === "SUMMARY" && s.item.id === "li:contact");
  return {
    ...base,
    github: base.github ?? (gh ? gh.item.detail.match(/github\.com\/[\w-]+/)?.[0] ?? null : null),
    linkedin: base.linkedin ?? (li ? li.item.detail : null),
  };
}

/**
 * Builds a track-specific resume. Every line comes from the student's resume or an imported
 * profile item they ticked, and carries that source. Nothing is generated from thin air.
 */
export function assembleResume(track: Track, sources: SourceSet): BuiltResume {
  const included = sources.items.filter(({ item }) => item.include && item.id !== "li:contact");
  const leftOutTicks = sources.items.filter(({ item }) => !item.include).length;
  const set: SourceSet = { resume: sources.resume, items: included };
  const sections: BuiltSection[] = [];
  const skipped: SectionKind[] = [];
  let leftOut = leftOutTicks;

  for (const kind of track.order) {
    const fromResume = resumeLines(sources.resume, kind);
    let lines: BuiltLine[];
    if (kind === "SKILLS") lines = skillsLine(set, track.focus, fromResume);
    else {
      const fromProfiles = included
        .filter(({ item }) => item.section === kind)
        .sort((a, b) => relevance(b.item.line, track.focus) - relevance(a.item.line, track.focus) || b.item.weight - a.item.weight)
        .filter(({ item }) => !isDuplicate(item.line, fromResume))
        .map(({ kind: src, item }) => ({ text: item.line, source: src as LineSource, bullet: kind !== "EDUCATION" }));
      lines = [...fromResume, ...fromProfiles];
    }
    if (track.blank?.section === kind) lines.push({ text: track.blank.text, source: "BLANK", bullet: false });
    const cap = MAX_LINES[kind];
    if (cap && lines.length > cap) {
      leftOut += lines.length - cap;
      lines = lines.slice(0, cap);
    }
    if (lines.length === 0) {
      if (kind !== "SUMMARY" && kind !== "CERTIFICATIONS") skipped.push(kind);
      continue;
    }
    // Standard heading names regardless of what the source called them: that's what ATS tools look for.
    sections.push({ kind, heading: SECTION_LABEL[kind], why: track.why[kind] ?? null, lines });
  }

  const allText = sections.flatMap((s) => s.lines.map((l) => l.text)).join("\n");
  const hasFocus = [...findSkills(allText)].some((k) => track.focus.includes(k));
  const blanks = (allText.match(PLACEHOLDER) ?? []).length;

  return { trackId: track.id, contact: contactFrom(sources), sections, skipped, gap: !hasFocus && track.gap ? track.gap : null, blanks, leftOut };
}
