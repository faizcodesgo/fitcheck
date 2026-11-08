import type { TrackId } from "@/lib/builder/tracks";

export type BoardKind = "greenhouse" | "lever" | "ashby";

export interface Board {
  company: string;
  kind: BoardKind;
  slug: string;
  tracks: TrackId[];
}

/**
 * Companies with public job-board APIs and roles in India, checked live on 2026-11-08. Service
 * companies, PSUs and most core-engineering firms post on their own portals, which have no
 * public API, so they aren't here; the openings page says so instead of pretending.
 */
export const BOARDS: Board[] = [
  { company: "Stripe", kind: "greenhouse", slug: "stripe", tracks: ["product", "fintech", "saas"] },
  { company: "Databricks", kind: "greenhouse", slug: "databricks", tracks: ["product", "saas", "data"] },
  { company: "MongoDB", kind: "greenhouse", slug: "mongodb", tracks: ["product", "saas", "data"] },
  { company: "Airbnb", kind: "greenhouse", slug: "airbnb", tracks: ["product"] },
  { company: "Coinbase", kind: "greenhouse", slug: "coinbase", tracks: ["fintech", "product"] },
  { company: "Rubrik", kind: "greenhouse", slug: "rubrik", tracks: ["saas", "product"] },
  { company: "Zscaler", kind: "greenhouse", slug: "zscaler", tracks: ["saas", "product"] },
  { company: "Okta", kind: "greenhouse", slug: "okta", tracks: ["saas"] },
  { company: "Twilio", kind: "greenhouse", slug: "twilio", tracks: ["saas", "product"] },
  { company: "Elastic", kind: "greenhouse", slug: "elastic", tracks: ["saas", "data"] },
  { company: "GitLab", kind: "greenhouse", slug: "gitlab", tracks: ["saas", "product"] },
  { company: "Samsara", kind: "greenhouse", slug: "samsara", tracks: ["saas", "semi"] },
  { company: "Pure Storage", kind: "greenhouse", slug: "purestorage", tracks: ["semi", "saas"] },
  { company: "Tenstorrent", kind: "greenhouse", slug: "tenstorrent", tracks: ["semi", "data"] },
  { company: "Druva", kind: "greenhouse", slug: "druva", tracks: ["saas"] },
  { company: "InMobi", kind: "greenhouse", slug: "inmobi", tracks: ["product", "data"] },
  { company: "HackerRank", kind: "greenhouse", slug: "hackerrank", tracks: ["product", "startup"] },
  { company: "Groww", kind: "greenhouse", slug: "groww", tracks: ["fintech", "product"] },
  { company: "IMC Trading", kind: "greenhouse", slug: "imc", tracks: ["fintech"] },
  { company: "Paytm", kind: "lever", slug: "paytm", tracks: ["fintech", "product"] },
  { company: "Meesho", kind: "lever", slug: "meesho", tracks: ["product", "data"] },
  { company: "CRED", kind: "lever", slug: "cred", tracks: ["fintech", "product", "startup"] },
  { company: "Zeta", kind: "lever", slug: "zeta", tracks: ["fintech", "saas"] },
  { company: "FamPay", kind: "lever", slug: "fampay", tracks: ["fintech", "startup"] },
  { company: "Pocket FM", kind: "lever", slug: "pocketfm", tracks: ["startup", "product"] },
  { company: "Sarvam AI", kind: "ashby", slug: "sarvam", tracks: ["data", "startup", "research"] },
  { company: "Supabase", kind: "ashby", slug: "supabase", tracks: ["startup", "saas"] },
  { company: "PostHog", kind: "ashby", slug: "posthog", tracks: ["startup", "saas"] },
  { company: "Atlan", kind: "ashby", slug: "atlan", tracks: ["saas", "data", "startup"] },
  { company: "Plane", kind: "ashby", slug: "plane", tracks: ["startup", "saas"] },
  { company: "Composio", kind: "ashby", slug: "composio", tracks: ["startup", "data"] },
  { company: "OpenAI", kind: "ashby", slug: "openai", tracks: ["data", "research"] },
  { company: "Ramp", kind: "ashby", slug: "ramp", tracks: ["fintech", "product"] },
];

/** Where students on tracks without public APIs should look. Links only; nothing is scraped. */
export const OFFICIAL_PORTALS: Partial<Record<TrackId, { name: string; url: string }[]>> = {
  service: [
    { name: "TCS NextStep", url: "https://nextstep.tcs.com" },
    { name: "Infosys careers", url: "https://www.infosys.com/careers/" },
    { name: "Wipro careers", url: "https://careers.wipro.com" },
    { name: "Accenture India careers", url: "https://www.accenture.com/in-en/careers" },
  ],
  psu: [{ name: "National Career Service", url: "https://www.ncs.gov.in" }],
  core: [{ name: "National Apprenticeship Training Scheme", url: "https://nats.education.gov.in" }],
};

export function boardsFor(track: TrackId): Board[] {
  return BOARDS.filter((b) => b.tracks.includes(track));
}

export function boardPublicUrl(b: Board): string {
  if (b.kind === "greenhouse") return `boards.greenhouse.io/${b.slug}`;
  if (b.kind === "lever") return `jobs.lever.co/${b.slug}`;
  return `jobs.ashbyhq.com/${b.slug}`;
}
