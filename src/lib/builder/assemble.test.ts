import { describe, expect, it } from "vitest";
import { DEMO_RESUME_TEXT } from "@/lib/fixtures/demo-resume";
import { checkRewrite } from "@/lib/bullets/fabrication";
import { githubItems } from "@/lib/profiles/github";
import { codeforcesItems, leetcodeItems } from "@/lib/profiles/competitive";
import { parseResumeSections } from "@/lib/resume/sections";
import { assembleResume, type SourceSet } from "./assemble";
import { TRACK_BY_ID, TRACKS } from "./tracks";

const repos = [
  { name: "fest-registration-api", description: "REST service for event sign-ups", fork: false, stargazers_count: 12, language: "TypeScript", topics: ["postgresql"] },
  { name: "attendance-tracker", description: "Marks attendance from a QR code", fork: false, stargazers_count: 2, language: "Python", topics: [] },
  { name: "dotfiles", description: null, fork: false, stargazers_count: 0, language: "Shell", topics: [] },
  { name: "react", description: "A JS library", fork: true, stargazers_count: 0, language: "JavaScript", topics: [] },
];
const gh = githubItems({ login: "ananya-demo", html_url: "https://github.com/ananya-demo", public_repos: 4 }, repos);
const lc = leetcodeItems({
  data: {
    matchedUser: { username: "ananya", submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count: 312 }, { difficulty: "Easy", count: 140 }, { difficulty: "Medium", count: 151 }, { difficulty: "Hard", count: 21 }] } },
    userContestRanking: { rating: 1642.4, topPercentage: 18.2, attendedContestsCount: 9 },
  },
})!;

function sources(withResume: boolean): SourceSet {
  return {
    resume: withResume ? parseResumeSections(DEMO_RESUME_TEXT) : null,
    items: [...gh.map((item) => ({ kind: "GITHUB" as const, item })), ...lc.map((item) => ({ kind: "LEETCODE" as const, item }))],
  };
}

describe("profile items", () => {
  it("ignores forks and leaves undescribed repos unticked with a reason", () => {
    expect(gh.find((i) => i.id === "gh:fork:react")).toMatchObject({ include: false, reason: expect.stringMatching(/Forks/) });
    expect(gh.find((i) => i.id === "gh:repo:dotfiles")).toMatchObject({ include: false });
    expect(gh.find((i) => i.id === "gh:repo:fest-registration-api")?.line).toBe("fest-registration-api (TypeScript, PostgreSQL): REST service for event sign-ups · 12 stars on GitHub");
  });

  it("builds LeetCode and Codeforces lines only from returned stats", () => {
    expect(lc.map((i) => i.line)).toEqual(["LeetCode: 312 problems solved (151 medium, 21 hard)", "LeetCode contest rating 1,642 (top 18%)"]);
    expect(codeforcesItems({ status: "OK", result: [{ handle: "x", rating: 1387, maxRating: 1450, rank: "pupil" }] })[0]!.line).toBe("Codeforces rating 1387, max 1450 (Pupil)");
    expect(codeforcesItems({ status: "OK", result: [{ handle: "x" }] })).toEqual([]);
  });

  it("returns null for a LeetCode user that doesn't exist", () => {
    expect(leetcodeItems({ data: { matchedUser: null, userContestRanking: null } })).toBeNull();
  });
});

describe("assembleResume", () => {
  it("never produces a line without a source, on any track", () => {
    for (const track of TRACKS) {
      const built = assembleResume(track, sources(true));
      for (const s of built.sections) for (const l of s.lines) expect(l.source).toMatch(/^(RESUME|GITHUB|LEETCODE|BLANK)$/);
    }
  });

  it("every line's text exists in its source: nothing is invented", () => {
    const set = sources(true);
    const built = assembleResume(TRACK_BY_ID.get("product")!, set);
    const resumeText = DEMO_RESUME_TEXT.replace(/\n(?=[a-z])/g, " ");
    for (const s of built.sections)
      for (const l of s.lines) {
        if (l.source === "RESUME") expect(resumeText).toContain(l.text.slice(0, 40));
        if (l.source === "GITHUB") expect(gh.map((i) => i.line)).toContain(l.text);
        if (l.source === "LEETCODE") expect(lc.map((i) => i.line)).toContain(l.text);
      }
  });

  it("orders sections by track: Projects first for product, Education first for service", () => {
    expect(assembleResume(TRACK_BY_ID.get("product")!, sources(true)).sections[0]!.kind).toBe("PROJECTS");
    expect(assembleResume(TRACK_BY_ID.get("service")!, sources(true)).sections[0]!.kind).toBe("EDUCATION");
  });

  it("drops unticked items and counts them as left out", () => {
    const built = assembleResume(TRACK_BY_ID.get("product")!, sources(false));
    const all = built.sections.flatMap((s) => s.lines.map((l) => l.text)).join("\n");
    expect(all).not.toMatch(/dotfiles|react/i);
    expect(built.leftOut).toBeGreaterThanOrEqual(3);
  });

  it("shows an honest gap instead of padding when the track's skills are absent", () => {
    const built = assembleResume(TRACK_BY_ID.get("semi")!, sources(true));
    expect(built.gap).toMatch(/Verilog/);
    expect(assembleResume(TRACK_BY_ID.get("product")!, sources(true)).gap).toBeNull();
  });

  it("adds a GATE blank for PSU and counts it", () => {
    const built = assembleResume(TRACK_BY_ID.get("psu")!, sources(true));
    const edu = built.sections.find((s) => s.kind === "EDUCATION")!;
    expect(edu.lines.at(-1)).toEqual({ text: "GATE score: [your GATE score and year]", source: "BLANK", bullet: false });
    expect(built.blanks).toBe(1);
  });

  it("skips sections no source can fill instead of making them up", () => {
    const built = assembleResume(TRACK_BY_ID.get("product")!, { resume: null, items: lc.map((item) => ({ kind: "LEETCODE" as const, item })) });
    expect(built.skipped).toEqual(expect.arrayContaining(["PROJECTS", "EXPERIENCE", "EDUCATION"]));
  });

  it("resume lines pass the no-fabrication check against themselves", () => {
    const built = assembleResume(TRACK_BY_ID.get("saas")!, sources(true));
    for (const s of built.sections) for (const l of s.lines) expect(checkRewrite(l.text, l.text).ok).toBe(true);
  });
});
