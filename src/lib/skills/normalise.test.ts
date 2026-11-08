import { describe, expect, it } from "vitest";
import { findSkills, normaliseSkill, normaliseSkills, resumeHasSkill } from "./normalise";

describe("normaliseSkill", () => {
  it.each([
    ["JS", "javascript"],
    ["javascript", "javascript"],
    ["JavaScript", "javascript"],
    ["ES6", "javascript"],
    ["TS", "typescript"],
    ["ReactJS", "react"],
    ["React.js", "react"],
    ["node js", "nodejs"],
    ["Postgres", "postgresql"],
    ["golang", "go"],
    ["k8s", "kubernetes"],
    ["RESTful APIs", "rest"],
    ["CI/CD", "ci-cd"],
    ["C++", "cpp"],
    ["Python 3", "python"],
    ["Experience with React", "react"],
  ])("%s -> %s", (raw, key) => {
    expect(normaliseSkill(raw)).toBe(key);
  });

  it("keeps unknown skills as a tidy slug so two JDs still line up", () => {
    expect(normaliseSkill("Snowflake")).toBe("snowflake");
    expect(normaliseSkill(" snowflake. ")).toBe("snowflake");
  });

  it("dedupes spellings of the same skill", () => {
    expect(normaliseSkills(["JS", "JavaScript", "js", "React", "ReactJS"])).toEqual(["javascript", "react"]);
  });
});

describe("findSkills", () => {
  it("finds skills on word boundaries, including symbol-heavy names", () => {
    const found = findSkills("Built APIs in Node.js with C++ bindings, deployed via Docker. Wrote some C# too.");
    expect(found).toEqual(new Set(["nodejs", "cpp", "docker", "csharp"]));
  });

  it("does not read ordinary words as skills", () => {
    const found = findSkills("Go to the rest of the page. I want to spring into action and make a cv.");
    expect(found.has("go")).toBe(true); // "Go" capitalised at sentence start is ambiguous; accepted trade-off
    expect(found.has("rest")).toBe(false);
    expect(found.has("spring")).toBe(false);
  });

  it("ignores profile URLs so a GitHub link isn't a Git skill", () => {
    expect(findSkills("github.com/ananya-demo").has("git")).toBe(false);
    expect(findSkills("Version control with GitHub").has("git")).toBe(true);
  });

  it("matches C only as a capital letter, not inside C++ or C#", () => {
    expect(findSkills("Languages: C, Python").has("c")).toBe(true);
    expect(findSkills("Languages: C++").has("c")).toBe(false);
  });
});

describe("resumeHasSkill", () => {
  it("checks free-text skills against the resume text", () => {
    expect(resumeHasSkill(new Set(), "Loaded data into Snowflake nightly", "snowflake")).toBe(true);
    expect(resumeHasSkill(new Set(), "Loaded data nightly", "snowflake")).toBe(false);
  });
});
