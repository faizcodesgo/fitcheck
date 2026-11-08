import { describe, expect, it } from "vitest";
import { BOARDS, boardsFor } from "./boards";
import { filterOpenings, matchesRoleType, openingFiltersSchema } from "./filters";
import { fromGreenhouse, fromLever, htmlToText, type Opening } from "./normalise";

const now = new Date("2026-11-08T12:00:00Z");
const op = (role: string, location: string, postedAt: string | null = "2026-11-05T00:00:00Z"): Opening => ({
  id: role,
  company: "Demo",
  role,
  location,
  url: "https://example.com",
  postedAt,
  dateKind: "posted",
  source: "x",
  description: null,
});

describe("openings filters", () => {
  const all = [
    op("Software Engineering Intern", "Bengaluru, India"),
    op("Senior Software Engineer", "Bengaluru"),
    op("Software Engineer, New Grad 2026", "Hyderabad, India"),
    op("Sales Intern", "Mumbai"),
    op("Backend Engineer", "Remote - India"),
    op("Data Intern", "San Francisco"),
    op("ML Intern", "Pune", "2026-09-01T00:00:00Z"),
  ];

  it("internship filter keeps engineering internships in India", () => {
    const f = openingFiltersSchema.parse({ track: "product", roleType: "internship", location: "india", withinDays: 30 });
    expect(filterOpenings(all, f, now).map((o) => o.role)).toEqual(["Software Engineering Intern"]);
  });

  it("full-time means early-career, never senior", () => {
    const f = openingFiltersSchema.parse({ track: "product", roleType: "fulltime", location: "india", withinDays: 30 });
    expect(filterOpenings(all, f, now).map((o) => o.role)).toEqual(["Software Engineer, New Grad 2026", "Backend Engineer"]);
  });

  it("remote means remote roles open to India", () => {
    const f = openingFiltersSchema.parse({ track: "product", roleType: "fulltime", location: "remote", withinDays: 30 });
    expect(filterOpenings(all, f, now).map((o) => o.role)).toEqual(["Backend Engineer"]);
  });

  it("respects the posted-within window", () => {
    const f = openingFiltersSchema.parse({ track: "data", roleType: "internship", location: "pune", withinDays: 7 });
    expect(filterOpenings(all, f, now)).toEqual([]);
  });

  it("rejects bad filter input", () => {
    expect(openingFiltersSchema.safeParse({ track: "astrology", roleType: "internship", location: "india", withinDays: 7 }).success).toBe(false);
    expect(openingFiltersSchema.safeParse({ track: "product", roleType: "internship", location: "india", withinDays: 3 }).success).toBe(false);
  });

  it("drops non-engineering roles", () => {
    expect(matchesRoleType(op("Account Executive Intern", "India"), "internship")).toBe(false);
    expect(matchesRoleType(op("Product Management Intern", "India"), "internship")).toBe(false);
    expect(matchesRoleType(op("Payments F&S Specialist", "India"), "fulltime")).toBe(false);
    expect(matchesRoleType(op("Strategy and Analytics Business Partner", "India"), "fulltime")).toBe(false);
    expect(matchesRoleType(op("Industrial Trainee", "India"), "internship")).toBe(false);
  });

  it("keeps technical roles", () => {
    expect(matchesRoleType(op("AI Researcher Intern", "India"), "internship")).toBe(true);
    expect(matchesRoleType(op("Design Verification Intern", "India"), "internship")).toBe(true);
    expect(matchesRoleType(op("Software Engineer, Backend", "India"), "fulltime")).toBe(true);
  });
});

describe("board normalisers", () => {
  it("maps Greenhouse and Lever listings to one shape", () => {
    const b = BOARDS[0]!;
    const gh = fromGreenhouse(b, { jobs: [{ id: 1, title: " SWE Intern ", absolute_url: "https://x/1", updated_at: "2026-11-01T00:00:00Z", location: { name: "Bengaluru" } }] });
    expect(gh[0]).toMatchObject({ id: `gh:${b.slug}:1`, role: "SWE Intern", location: "Bengaluru", dateKind: "updated" });
    const lv = fromLever(b, [{ id: "a", text: "Intern", hostedUrl: "https://y", createdAt: Date.parse("2026-11-02"), categories: { location: "Pune" } }]);
    expect(lv[0]).toMatchObject({ location: "Pune", dateKind: "posted", postedAt: "2026-11-02T00:00:00.000Z" });
  });

  it("turns Greenhouse's escaped HTML into readable text", () => {
    expect(htmlToText("&lt;p&gt;Build &amp;amp; ship&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Go&lt;/li&gt;&lt;/ul&gt;")).toBe("Build & ship\n• Go");
  });

  it("every track that has boards has at least two companies", () => {
    for (const t of ["product", "saas", "startup", "fintech", "data", "semi"] as const) expect(boardsFor(t).length).toBeGreaterThanOrEqual(2);
  });
});
