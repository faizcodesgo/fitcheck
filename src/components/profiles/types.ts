import type { ProfileItem, ProfileKind } from "@/lib/profiles/types";

export interface SourceView {
  kind: ProfileKind;
  handle: string;
  items: ProfileItem[];
  fetchedAt: string;
}

export type SourceError =
  | { kind: "notfound"; message: string }
  | { kind: "rate"; message: string; retryAt: number }
  | { kind: "other"; message: string };

export const KIND_ORDER: ProfileKind[] = ["GITHUB", "LEETCODE", "CODEFORCES", "PORTFOLIO", "LINKEDIN_PDF"];
