import type { SectionKind } from "@/lib/resume/types";

export const PROFILE_KINDS = ["GITHUB", "LEETCODE", "CODEFORCES", "PORTFOLIO", "LINKEDIN_PDF"] as const;
export type ProfileKind = (typeof PROFILE_KINDS)[number];

export const SOURCE_LABEL: Record<ProfileKind | "RESUME" | "BLANK", string> = {
  GITHUB: "GitHub",
  LEETCODE: "LeetCode",
  CODEFORCES: "Codeforces",
  PORTFOLIO: "Portfolio",
  LINKEDIN_PDF: "LinkedIn PDF",
  RESUME: "Your resume",
  BLANK: "You fill in",
};

export interface ProfileItem {
  /** Stable across re-imports so the student's ticks survive a refresh. */
  id: string;
  section: SectionKind;
  /** Short label for the "What we found" list. */
  title: string;
  detail: string;
  /** The exact line that goes on the resume. Built only from fetched facts. */
  line: string;
  skills: string[];
  include: boolean;
  /** Why an item starts unticked, e.g. "Forks are ignored". */
  reason?: string;
  /** Sort weight inside its section (stars, rating...). */
  weight: number;
}
