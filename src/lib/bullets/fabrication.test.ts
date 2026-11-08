import { describe, expect, it } from "vitest";
import { checkRewrite, fillPlaceholders, placeholdersIn } from "./fabrication";
import { fallbackRewrite } from "./fallback";

const ORIGINAL = "Worked on building backend endpoints in Node.js and Express for the fest website, handling 3,000 registrations.";

describe("no-fabrication rule", () => {
  it("catches a skill slipped in as a reworded phrase", () => {
    const rewrite = "Built REST-style backend endpoints in Node.js and Express for the fest website, handling 3000 registrations and cutting response time by [X%].";
    expect(checkRewrite(ORIGINAL, rewrite)).toEqual({ ok: false, newSkills: ["REST APIs"], newNumbers: [] });
  });

  it("accepts a rewrite that only rewords and adds placeholders", () => {
    const rewrite = "Built backend endpoints in Node.js and Express for the fest website, handling 3,000 registrations with [X%] fewer errors.";
    expect(checkRewrite(ORIGINAL, rewrite).ok).toBe(true);
  });

  it("rejects a rewrite that adds a skill the bullet never mentioned", () => {
    const result = checkRewrite(ORIGINAL, "Built endpoints in Node.js, Express and Redis, handling 3,000 registrations.");
    expect(result.ok).toBe(false);
    expect(result.newSkills).toEqual(["Redis"]);
  });

  it("rejects an invented metric", () => {
    const result = checkRewrite(ORIGINAL, "Built endpoints in Node.js and Express, handling 3,000 registrations and cutting latency by 40%.");
    expect(result.ok).toBe(false);
    expect(result.newNumbers).toEqual(["40"]);
  });

  it("rejects invented numbers written as words", () => {
    expect(checkRewrite("Built the fest website in React.", "Built the fest website in React, doubling sign-ups.").newNumbers).toEqual(["doubling"]);
    expect(checkRewrite("Built the fest website in React.", "Built the fest website in React for five colleges.").newNumbers).toEqual(["five"]);
  });

  it("allows numbers that only appear inside placeholders", () => {
    expect(checkRewrite("Built a bot in Python.", "Built a Python bot used by [N, e.g. 400] students.").ok).toBe(true);
  });

  it("treats 3,000 and 3000 as the same number", () => {
    expect(checkRewrite("handled 3,000 sign-ups", "Handled 3000 sign-ups").ok).toBe(true);
  });
});

describe("placeholders", () => {
  it("finds and fills them in order, leaving unfilled ones visible", () => {
    const text = "Cut query time by [X%] by [what you changed].";
    expect(placeholdersIn(text)).toEqual(["[X%]", "[what you changed]"]);
    expect(fillPlaceholders(text, ["40%", ""])).toBe("Cut query time by 40% by [what you changed].");
  });
});

describe("fallbackRewrite", () => {
  it("swaps a weak opener and adds a result blank without inventing anything", () => {
    const r = fallbackRewrite("Responsible for writing PostgreSQL queries for the registration dashboard.");
    expect(r?.rewrite).toBe("Handled writing PostgreSQL queries for the registration dashboard, [result: what changed and by how much].");
    expect(checkRewrite("Responsible for writing PostgreSQL queries for the registration dashboard.", r!.rewrite).ok).toBe(true);
  });

  it("never upgrades 'helped' into leadership", () => {
    expect(fallbackRewrite("Helped with deploying the service using Docker.")?.rewrite).toMatch(/^Contributed to deploying/);
  });

  it("leaves a strong bullet with a result alone", () => {
    expect(fallbackRewrite("Cut build time by 30% by caching dependencies.")).toBeNull();
  });
});
