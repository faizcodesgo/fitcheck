import { z } from "zod";
import { TRACK_IDS } from "@/lib/builder/tracks";
import type { Opening } from "./normalise";

export const ROLE_TYPES = ["internship", "fulltime"] as const;
export const LOCATIONS = ["india", "bengaluru", "hyderabad", "pune", "mumbai", "delhi-ncr", "chennai", "remote"] as const;
export const WITHIN_DAYS = [1, 7, 30] as const;

export const openingFiltersSchema = z.object({
  track: z.enum(TRACK_IDS),
  roleType: z.enum(ROLE_TYPES),
  location: z.enum(LOCATIONS),
  withinDays: z.coerce.number().pipe(z.union([z.literal(1), z.literal(7), z.literal(30)])),
});
export type OpeningFilters = z.infer<typeof openingFiltersSchema>;

const PLACE: Record<(typeof LOCATIONS)[number], RegExp> = {
  india: /india|bengaluru|bangalore|hyderabad|pune|mumbai|gurgaon|gurugram|noida|chennai|delhi|kolkata|ahmedabad|kochi|jaipur|\bIN\b/i,
  bengaluru: /bengaluru|bangalore/i,
  hyderabad: /hyderabad/i,
  pune: /pune/i,
  mumbai: /mumbai|navi mumbai|thane/i,
  "delhi-ncr": /delhi|gurgaon|gurugram|noida|ncr/i,
  chennai: /chennai/i,
  remote: /remote|anywhere|work from home/i,
};

const EARLY_CAREER = /\b(intern(ship)?s?|trainee|apprentice|new grad(uate)?|graduate|campus|university|fresher|early[\s-]career|entry[\s-]level|associate software|junior|SDE[\s-]?(I|1)\b|engineer I\b|software engineer 1\b)/i;
const INTERNSHIP = /\b(intern(ship)?s?|trainee|apprentice|co-?op)\b/i;
const SENIOR = /\b(senior|sr\.?|staff|principal|lead|manager|director|head of|vp|architect|distinguished|II|III|IV|2|3)\b/i;
/** Students here want technical roles: the title must name the kind of work. */
const TECHNICAL =
  /\b(engineer(ing)?|developer|sde|swe|software|programmer|backend|back-end|frontend|front-end|full[\s-]?stack|mobile|android|ios|data|machine learning|ml|ai|research(er)?|scientist|devops|sre|site reliability|infrastructure|platform|cloud|security|qa|test|verification|rtl|asic|fpga|firmware|embedded|hardware|silicon|vlsi|quant)\b/i;
/** Even with a technical word, these are sales, legal, product or ops roles. */
const NON_TECH =
  /\b(sales|account executive|account manager|legal|counsel|recruit(er|ing)?|talent|marketing|payroll|finance manager|accountant|hr|people partner|customer success|business development|bdr|sdr|product manag(er|ement)|program manag(er|ement)|business partner|specialist|operations)\b/i;

export function matchesLocation(o: Opening, location: OpeningFilters["location"]): boolean {
  if (location === "remote") return PLACE.remote.test(o.location) && (PLACE.india.test(o.location) || /\b(apac|asia|global|anywhere|worldwide)\b/i.test(o.location));
  return PLACE[location].test(o.location);
}

export function matchesRoleType(o: Opening, roleType: OpeningFilters["roleType"]): boolean {
  if (NON_TECH.test(o.role) || !TECHNICAL.test(o.role)) return false;
  if (roleType === "internship") return INTERNSHIP.test(o.role);
  // "Full-time" for a student means early-career: new grad, associate, SDE-1 and similar.
  return !INTERNSHIP.test(o.role) && (EARLY_CAREER.test(o.role) || !SENIOR.test(o.role));
}

export function withinWindow(o: Opening, days: number, now: Date): boolean {
  if (!o.postedAt) return days >= 30;
  const t = Date.parse(o.postedAt);
  return Number.isFinite(t) && now.getTime() - t <= days * 86_400_000;
}

export function filterOpenings(all: readonly Opening[], f: OpeningFilters, now: Date): Opening[] {
  return all.filter((o) => matchesLocation(o, f.location) && matchesRoleType(o, f.roleType) && withinWindow(o, f.withinDays, now));
}

export function filterKey(f: OpeningFilters): string {
  return `${f.track}|${f.roleType}|${f.location}|${f.withinDays}`;
}
