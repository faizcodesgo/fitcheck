import { describe, expect, it } from "vitest";
import { assembleResume } from "@/lib/builder/assemble";
import { TRACK_BY_ID } from "@/lib/builder/tracks";
import { DEMO_RESUME_TEXT } from "@/lib/fixtures/demo-resume";
import { runAtsChecks } from "@/lib/resume/ats";
import { parseResumeSections } from "@/lib/resume/sections";
import { extractResumeFile } from "./extract";
import { renderResumePdf } from "./pdf";

describe("PDF export → upload round trip", () => {
  it("a resume FitCheck exports parses back into the same sections and passes the ATS checks", async () => {
    const built = assembleResume(TRACK_BY_ID.get("product")!, { resume: parseResumeSections(DEMO_RESUME_TEXT), items: [] });
    const bytes = await renderResumePdf(built);
    const file = new File([Buffer.from(bytes)], "demo.pdf", { type: "application/pdf" });

    const extracted = await extractResumeFile(file);
    expect(extracted.facts).toMatchObject({ kind: "PDF", pages: 1 });

    const parsed = parseResumeSections(extracted.text);
    expect(parsed.sections.map((s) => s.kind)).toEqual(built.sections.map((s) => s.kind));
    expect(parsed.contact.email).toBe("ananya.rao.demo@example.com");

    const ats = runAtsChecks(extracted.text, parsed, extracted.facts);
    const failing = ats.checks.filter((c) => c.status === "fail").map((c) => c.id);
    expect(failing).toEqual([]);
  });

  it("rejects a file that only pretends to be a PDF", async () => {
    const fake = new File([Buffer.from("hello, I am a text file")], "resume.pdf", { type: "application/pdf" });
    await expect(extractResumeFile(fake)).rejects.toMatchObject({ status: 415 });
  });

  it("rejects files over 5 MB before reading them", async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.pdf");
    await expect(extractResumeFile(big)).rejects.toMatchObject({ status: 413 });
  });
});
