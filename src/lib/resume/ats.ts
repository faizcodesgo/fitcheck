import { improvableBullets, sectionOf } from "./sections";
import { SECTION_LABEL, type AtsCheck, type AtsReport, type ParsedResume, type SectionKind } from "./types";

export interface FileFacts {
  kind: "PDF" | "DOCX" | "GENERATED";
  bytes: number;
  pages: number | null;
  /** DOCX only: the document uses tables, which many ATS tools read out of order. */
  hasTables?: boolean;
  /** DOCX only: text boxes or images carrying text. */
  hasImages?: boolean;
}

const REQUIRED: SectionKind[] = ["EDUCATION", "SKILLS"];
const WEAK_OPENERS = /^(responsible for|worked on|helped( with)?|assisted( in| with)?|involved in|participated in|tasked with|duties included|was part of)\b/i;
// Icon fonts (Font Awesome etc.) export as private-use characters that come out as boxes in ATS text.
const ICON_GLYPHS = /[-�]/g;

function check(id: string, title: string, status: AtsCheck["status"], detail: string, fix?: string): AtsCheck {
  return status === "pass" ? { id, title, status, detail } : { id, title, status, detail, fix };
}

function textCheck(text: string): AtsCheck {
  const letters = (text.match(/\p{L}/gu) ?? []).length;
  if (letters < 250)
    return check(
      "text",
      "Text can be read",
      "fail",
      `Only ${letters} letters could be read from the file. It's probably a scanned image or exported as pictures.`,
      "Export the resume from Word or Google Docs as a PDF with selectable text.",
    );
  return check("text", "Text can be read", "pass", `${letters.toLocaleString("en-IN")} letters read cleanly.`);
}

function layoutCheck(text: string, file: FileFacts): AtsCheck {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const short = lines.filter((l) => l.length > 0 && l.length < 18).length;
  const shortRatio = lines.length ? short / lines.length : 0;
  const icons = (text.match(ICON_GLYPHS) ?? []).length;
  const problems: string[] = [];
  if (file.hasTables) problems.push("it uses tables");
  if (shortRatio > 0.45 && lines.length > 25) problems.push("lots of short fragments, which usually means two columns or a sidebar");
  if (icons > 2) problems.push(`${icons} icon characters that come out as boxes`);
  if (problems.length === 0) return check("layout", "Single-column layout", "pass", "Text reads top to bottom in one column.");
  return check(
    "layout",
    "Single-column layout",
    problems.length > 1 || file.hasTables ? "fail" : "warn",
    `ATS tools may read this out of order: ${problems.join("; ")}.`,
    "Use one column, no tables or text boxes, and plain text instead of icons for email and phone.",
  );
}

function sectionNamesCheck(parsed: ParsedResume): AtsCheck {
  const missing = REQUIRED.filter((k) => !sectionOf(parsed, k));
  if (!sectionOf(parsed, "EXPERIENCE") && !sectionOf(parsed, "PROJECTS")) missing.push("EXPERIENCE");
  const odd = parsed.unknownHeadings.slice(0, 3);
  if (missing.length === 0 && odd.length === 0)
    return check("sections", "Standard section names", "pass", "Found " + parsed.sections.map((s) => s.heading).join(", ") + ".");
  const parts: string[] = [];
  if (missing.length) parts.push(`No ${missing.map((k) => SECTION_LABEL[k]).join(" or ")} heading found`);
  if (odd.length) parts.push(`these headings aren't standard: ${odd.map((h) => `"${h}"`).join(", ")}`);
  return check(
    "sections",
    "Standard section names",
    missing.length ? "fail" : "warn",
    parts.join("; ") + ".",
    "Use plain headings ATS tools look for: Education, Experience, Projects, Skills.",
  );
}

function contactCheck(parsed: ParsedResume): AtsCheck {
  const c = parsed.contact;
  const missing = [!c.email && "email", !c.phone && "phone number", !c.linkedin && !c.github && "LinkedIn or GitHub link"].filter(
    (x): x is string => Boolean(x),
  );
  if (missing.length === 0) return check("contact", "Contact details", "pass", "Email, phone and a profile link are all present.");
  return check(
    "contact",
    "Contact details",
    !c.email || !c.phone ? "fail" : "warn",
    `Missing: ${missing.join(", ")}.`,
    "Put your email, phone and LinkedIn as plain text in the first two lines, not in the page header.",
  );
}

function fileCheck(file: FileFacts): AtsCheck {
  if (file.kind === "GENERATED") return check("file", "File format", "pass", "Built by FitCheck as a text PDF.");
  const kb = Math.max(1, Math.round(file.bytes / 1024));
  const issues: string[] = [];
  if (file.pages && file.pages > 2) issues.push(`${file.pages} pages (students should stay at 1)`);
  else if (file.pages === 2) issues.push("2 pages; one page is the norm for internships and placements");
  if (kb > 2048) issues.push(`${kb} KB, large for a text resume`);
  if (file.hasImages) issues.push("contains images, which ATS tools skip");
  const label = file.kind === "PDF" ? "PDF" : "Word (DOCX)";
  if (issues.length === 0) return check("file", "File format", "pass", `${label}, ${file.pages ? `${file.pages} page, ` : ""}${kb} KB.`);
  return check("file", "File format", file.pages && file.pages > 2 ? "fail" : "warn", `${label}: ${issues.join("; ")}.`, "Trim to one page and keep images out.");
}

function bulletCheck(parsed: ParsedResume): AtsCheck {
  const bullets = improvableBullets(parsed);
  if (bullets.length === 0)
    return check("bullets", "Bullet points", "warn", "No bullet points found under Experience or Projects.", "Describe each project or internship in 2–4 bullets.");
  const weak = bullets.filter((b) => WEAK_OPENERS.test(b.text)).length;
  const long = bullets.filter((b) => b.text.length > 240).length;
  const withNumbers = bullets.filter((b) => /\d/.test(b.text)).length;
  const notes: string[] = [];
  if (weak) notes.push(`${weak} start with a weak phrase like "Worked on"`);
  if (long) notes.push(`${long} run longer than two lines`);
  if (withNumbers === 0) notes.push("none mention a number or result");
  if (notes.length === 0) return check("bullets", "Bullet points", "pass", `${bullets.length} bullets, most start with an action and show a result.`);
  return check("bullets", "Bullet points", "warn", `${bullets.length} bullets: ${notes.join(", ")}.`, "Open the bullet improver for rewrites.");
}

/** Deterministic ATS checks. No AI involved, so the same file always gets the same report. */
export function runAtsChecks(text: string, parsed: ParsedResume, file: FileFacts): AtsReport {
  const checks = [textCheck(text), layoutCheck(text, file), sectionNamesCheck(parsed), contactCheck(parsed), fileCheck(file), bulletCheck(parsed)];
  return { checks, passed: checks.filter((c) => c.status === "pass").length };
}
