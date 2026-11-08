export const SECTION_KINDS = [
  "SUMMARY",
  "EDUCATION",
  "EXPERIENCE",
  "PROJECTS",
  "SKILLS",
  "ACHIEVEMENTS",
  "CERTIFICATIONS",
  "OTHER",
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

export const SECTION_LABEL: Record<SectionKind, string> = {
  SUMMARY: "Summary",
  EDUCATION: "Education",
  EXPERIENCE: "Experience",
  PROJECTS: "Projects",
  SKILLS: "Skills",
  ACHIEVEMENTS: "Achievements",
  CERTIFICATIONS: "Certifications",
  OTHER: "Other",
};

export interface ResumeLine {
  text: string;
  bullet: boolean;
}

export interface ResumeSection {
  kind: SectionKind;
  /** The heading exactly as written, so ATS checks can flag non-standard names. */
  heading: string;
  lines: ResumeLine[];
}

export interface ContactInfo {
  name: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  website: string | null;
}

export interface ParsedResume {
  contact: ContactInfo;
  sections: ResumeSection[];
  /** Short heading-like lines we couldn't map to a standard section. */
  unknownHeadings: string[];
}

export type CheckStatus = "pass" | "warn" | "fail";

export interface AtsCheck {
  id: string;
  title: string;
  status: CheckStatus;
  detail: string;
  /** What to do about it, shown only when status isn't pass. */
  fix?: string;
}

export interface AtsReport {
  checks: AtsCheck[];
  passed: number;
}
