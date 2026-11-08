import { describe, expect, it } from "vitest";
import { DEMO_RESUME_TEXT } from "@/lib/fixtures/demo-resume";
import { runAtsChecks } from "./ats";
import { replaceLines, resumeChunks } from "./chunks";
import { detectHeading, improvableBullets, parseResumeSections, sectionOf } from "./sections";

describe("parseResumeSections", () => {
  const parsed = parseResumeSections(DEMO_RESUME_TEXT);

  it("finds the standard sections in order", () => {
    expect(parsed.sections.map((s) => s.kind)).toEqual(["EDUCATION", "EXPERIENCE", "PROJECTS", "SKILLS", "ACHIEVEMENTS"]);
  });

  it("extracts contact details from the header", () => {
    expect(parsed.contact).toMatchObject({
      name: "Ananya Rao (DEMO)",
      email: "ananya.rao.demo@example.com",
      phone: "+91 98765 43210",
      linkedin: "linkedin.com/in/ananya-rao-demo",
      github: "github.com/ananya-rao-demo",
    });
  });

  it("glues a bullet that PDF extraction wrapped onto two lines back together", () => {
    const exp = sectionOf(parsed, "EXPERIENCE")!;
    expect(exp.lines[1]).toEqual({
      text: "Worked on building backend endpoints in Node.js and Express for the college fest website, handling 3,000 registrations over two days.",
      bullet: true,
    });
    expect(exp.lines).toHaveLength(4);
  });

  it("maps common heading variants", () => {
    expect(detectHeading("Technical Skills:")).toBe("SKILLS");
    expect(detectHeading("INTERNSHIPS")).toBe("EXPERIENCE");
    expect(detectHeading("Academic Projects")).toBe("PROJECTS");
    expect(detectHeading("Positions of Responsibility")).toBe("ACHIEVEMENTS");
    expect(detectHeading("• Skills")).toBeNull();
    expect(detectHeading("Built a skills matrix for the team")).toBeNull();
  });

  it("merges two headings of the same kind into one section", () => {
    const p = parseResumeSections("Name\nInternships\nIntern at A\nWork Experience\nEngineer at B\nSkills\nGo");
    expect(p.sections.map((s) => s.kind)).toEqual(["EXPERIENCE", "SKILLS"]);
    expect(sectionOf(p, "EXPERIENCE")!.lines.map((l) => l.text)).toEqual(["Intern at A", "Engineer at B"]);
  });

  it("records heading-like lines it couldn't place, for the ATS check", () => {
    const p = parseResumeSections("Name\nSkills\nPython\nWHERE I WORKED\nAcme intern");
    expect(p.unknownHeadings).toEqual(["WHERE I WORKED"]);
  });

  it("treats a resume with no recognised headings as all header", () => {
    const p = parseResumeSections("Just a paragraph about me\nand another line");
    expect(p.sections).toEqual([]);
  });

  it("lists bullets the improver can work on", () => {
    const counts = improvableBullets(parsed).reduce<Record<string, number>>((acc, b) => ({ ...acc, [b.section]: (acc[b.section] ?? 0) + 1 }), {});
    expect(counts).toEqual({ EXPERIENCE: 3, PROJECTS: 3, ACHIEVEMENTS: 1 });
  });
});

describe("resume chunks", () => {
  it("numbers every line globally and replaces by position", () => {
    const parsed = parseResumeSections(DEMO_RESUME_TEXT);
    const chunks = resumeChunks(parsed);
    expect(chunks[0]).toMatchObject({ position: 0, section: "EDUCATION" });
    const target = chunks.find((c) => c.text.startsWith("Responsible for"))!;
    const next = replaceLines(parsed, new Map([[target.position, "Wrote PostgreSQL queries for the registration dashboard."]]));
    expect(resumeChunks(next)[target.position]!.text).toBe("Wrote PostgreSQL queries for the registration dashboard.");
    expect(resumeChunks(parsed)[target.position]!.text).toMatch(/^Responsible/);
  });
});

describe("runAtsChecks", () => {
  const file = { kind: "PDF" as const, bytes: 80_000, pages: 1 };

  it("passes a clean single-column resume on the structural checks", () => {
    const parsed = parseResumeSections(DEMO_RESUME_TEXT);
    const report = runAtsChecks(DEMO_RESUME_TEXT, parsed, file);
    const byId = Object.fromEntries(report.checks.map((c) => [c.id, c.status]));
    expect(byId).toMatchObject({ text: "pass", layout: "pass", sections: "pass", contact: "pass", file: "pass" });
    expect(byId.bullets).toBe("warn"); // "Worked on", "Responsible for", "Helped with"
  });

  it("fails a scanned resume with no text", () => {
    const report = runAtsChecks("", parseResumeSections(""), file);
    expect(report.checks.find((c) => c.id === "text")!.status).toBe("fail");
  });

  it("fails when email or phone is missing", () => {
    const text = DEMO_RESUME_TEXT.replace("ananya.rao.demo@example.com | ", "");
    const report = runAtsChecks(text, parseResumeSections(text), file);
    expect(report.checks.find((c) => c.id === "contact")).toMatchObject({ status: "fail", detail: expect.stringContaining("email") });
  });

  it("flags tables in a DOCX and a 3-page file", () => {
    const parsed = parseResumeSections(DEMO_RESUME_TEXT);
    const report = runAtsChecks(DEMO_RESUME_TEXT, parsed, { kind: "DOCX", bytes: 50_000, pages: 3, hasTables: true });
    expect(report.checks.find((c) => c.id === "layout")!.status).toBe("fail");
    expect(report.checks.find((c) => c.id === "file")!.status).toBe("fail");
  });
});
