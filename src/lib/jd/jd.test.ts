import { describe, expect, it } from "vitest";
import { DEMO_JD_BACKEND } from "@/lib/fixtures/demo-resume";
import { normaliseJob, scanTerms } from "./normalise";
import { detectLevel, extractJobByRules } from "./rules";
import { aiJobSchema } from "./schema";

describe("aiJobSchema", () => {
  it("rejects a model answer with the wrong shape", () => {
    expect(aiJobSchema.safeParse({ mustHave: "React" }).success).toBe(false);
    expect(
      aiJobSchema.safeParse({ company: null, role: null, mustHave: [], niceToHave: [], experienceLevel: "wizard", minYears: null, responsibilities: [], keywords: [] }).success,
    ).toBe(false);
  });
});

describe("normaliseJob", () => {
  const job = normaliseJob(
    {
      company: " Ledgerline ",
      role: "Backend Developer Intern",
      mustHave: ["JS", "JavaScript", "React/Next.js", "CI/CD", "Strong communication", "Bachelor's degree in CS"],
      niceToHave: ["javascript", "k8s", "Snowflake"],
      experienceLevel: "internship",
      minYears: null,
      responsibilities: ["Build APIs", "Build APIs", "Write tests"],
      keywords: ["payments", "invoicing", "made-up-term"],
    },
    "We build payments and invoicing software.",
  );

  it("collapses JS and JavaScript into one canonical skill", () => {
    expect(job.mustHave.filter((s) => s.key === "javascript")).toHaveLength(1);
  });

  it("splits combined items but keeps CI/CD whole", () => {
    expect(job.mustHave.map((s) => s.key)).toEqual(["javascript", "react", "nextjs", "ci-cd", "communication"]);
  });

  it("drops degree requirements from skills", () => {
    expect(job.mustHave.map((s) => s.label)).not.toContain("Bachelor's degree in CS");
  });

  it("a skill in both lists counts once, as a must-have", () => {
    expect(job.niceToHave.map((s) => s.key)).toEqual(["kubernetes", "snowflake"]);
  });

  it("keeps only keywords that appear in the JD text", () => {
    expect(job.keywords).toEqual(["payments", "invoicing"]);
    expect(job.company).toBe("Ledgerline");
    expect(job.responsibilities).toEqual(["Build APIs", "Write tests"]);
  });

  it("scans for the JD's own spelling", () => {
    expect(scanTerms(job)).toContain("k8s");
  });
});

describe("extractJobByRules", () => {
  const ai = extractJobByRules(DEMO_JD_BACKEND);

  it("reads requirements and nice-to-haves from the headings", () => {
    expect(ai.mustHave).toEqual(expect.arrayContaining(["Java", "Node.js", "REST APIs", "SQL", "PostgreSQL", "Git"]));
    expect(ai.niceToHave).toEqual(expect.arrayContaining(["Kubernetes", "Redis", "CI/CD"]));
    // Docker and AWS appear under "What you'll do" too, so they're required, not nice-to-have.
    expect(ai.niceToHave).not.toContain("Docker");
  });

  it("collects responsibilities as sentences", () => {
    expect(ai.responsibilities[0]).toBe("Design and build REST APIs for invoicing and payouts");
    expect(ai.experienceLevel).toBe("internship");
  });

  it("output passes the same schema as the model's", () => {
    expect(aiJobSchema.safeParse(ai).success).toBe(true);
  });
});

describe("detectLevel", () => {
  it.each([
    ["Software Engineering Intern, summer 2026", "internship"],
    ["New grad SDE, 0-1 years", "fresher"],
    ["Backend engineer, 2+ years of experience", "junior"],
    ["Senior engineer with 6+ years", "senior"],
  ])("%s -> %s", (text, level) => {
    expect(detectLevel(text).level).toBe(level);
  });
});
