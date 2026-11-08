/**
 * Server constants the browser needs. Copied rather than imported so zod stays out of the client
 * bundle; the type annotations make the build fail if they ever drift from the server's values.
 */
type Validation = typeof import("@/lib/validation");
type Filters = typeof import("@/lib/openings/filters");

export const JD_MIN: Validation["JD_MIN"] = 200;
export const JD_MAX: Validation["JD_MAX"] = 20_000;

export const STATUSES: Validation["STATUSES"] = ["SAVED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];
export type JobStatus = Validation["STATUSES"][number];
export const STATUS_LABEL: Record<JobStatus, string> = { SAVED: "Saved", APPLIED: "Applied", INTERVIEW: "Interview", OFFER: "Offer", REJECTED: "Rejected" };

export const LOCATIONS: Filters["LOCATIONS"] = ["india", "bengaluru", "hyderabad", "pune", "mumbai", "delhi-ncr", "chennai", "remote"];
export type Location = Filters["LOCATIONS"][number];
export const LOCATION_LABEL: Record<Location, string> = {
  india: "Anywhere in India",
  bengaluru: "Bengaluru",
  hyderabad: "Hyderabad",
  pune: "Pune",
  mumbai: "Mumbai",
  "delhi-ncr": "Delhi NCR",
  chennai: "Chennai",
  remote: "Remote only",
};
export type RoleType = Filters["ROLE_TYPES"][number];
export const WITHIN_DAYS: Filters["WITHIN_DAYS"] = [1, 7, 30];
export type WithinDays = Filters["WITHIN_DAYS"][number];
