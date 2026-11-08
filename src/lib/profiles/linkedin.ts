import { parseResumeSections } from "@/lib/resume/sections";
import { findSkills, normaliseSkill } from "@/lib/skills/normalise";
import type { ProfileItem } from "./types";

const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*";
const DATE_RANGE = new RegExp(`^${MONTH}?\\s*\\d{4}\\s*[-–]\\s*(?:Present|${MONTH}?\\s*\\d{4})`, "i");
const PAGE_FOOTER = /^Page \d+ of \d+$/i;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);

function experienceItems(lines: string[]): ProfileItem[] {
  const items: ProfileItem[] = [];
  lines.forEach((line, i) => {
    if (!DATE_RANGE.test(line)) return;
    // LinkedIn's PDF prints Company, then Title, then the date range.
    const roleTitle = lines[i - 1];
    const company = lines[i - 2];
    if (!roleTitle || !company || DATE_RANGE.test(roleTitle)) return;
    const dates = line.replace(/\s*\(.*\)$/, "");
    items.push({
      id: `li:exp:${slug(company + roleTitle)}`,
      section: "EXPERIENCE",
      title: `${roleTitle} · ${company}`,
      detail: dates,
      line: `${roleTitle} · ${company} · ${dates}`,
      skills: [...findSkills(roleTitle)],
      include: true,
      weight: 10,
    });
    // Description lines that follow belong to this role.
    for (let j = i + 1; j < lines.length && j < i + 8; j++) {
      const d = lines[j]!;
      if (DATE_RANGE.test(lines[j + 1] ?? "") || DATE_RANGE.test(lines[j + 2] ?? "")) break;
      if (d.length < 40) continue;
      items.push({
        id: `li:exp:${slug(company + roleTitle)}:${j - i}`,
        section: "EXPERIENCE",
        title: d.slice(0, 70) + (d.length > 70 ? "…" : ""),
        detail: `from ${company}`,
        line: d,
        skills: [...findSkills(d)],
        include: true,
        weight: 9,
      });
    }
  });
  return items;
}

/** Reads LinkedIn's "Save to PDF" export. Only what's printed in the PDF becomes an item. */
export function linkedinItems(text: string): ProfileItem[] {
  const clean = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !PAGE_FOOTER.test(l))
    .join("\n");
  const parsed = parseResumeSections(clean);
  const items: ProfileItem[] = [];
  const url = clean.match(/(?:www\.)?linkedin\.com\/in\/[\w%-]+/i)?.[0];
  if (url) items.push({ id: "li:contact", section: "SUMMARY", title: "LinkedIn URL", detail: url, line: url, skills: [], include: true, weight: 0 });

  for (const s of parsed.sections) {
    const lines = s.lines.map((l) => l.text);
    if (s.kind === "EXPERIENCE") items.push(...experienceItems(lines));
    if (s.kind === "SKILLS") {
      const skills = lines.flatMap((l) => l.split(/,|·/)).map((x) => x.trim()).filter(Boolean);
      if (skills.length)
        items.push({ id: "li:skills", section: "SKILLS", title: "Top skills", detail: skills.join(", "), line: `Skills: ${skills.join(", ")}`, skills: skills.map(normaliseSkill), include: true, weight: 0 });
    }
    if (s.kind === "CERTIFICATIONS" || s.kind === "ACHIEVEMENTS")
      lines.forEach((l) =>
        items.push({ id: `li:${s.kind.toLowerCase()}:${slug(l)}`, section: s.kind, title: l, detail: s.heading, line: l, skills: [...findSkills(l)], include: true, weight: 5 }),
      );
    if (s.kind === "EDUCATION")
      lines.forEach((l) =>
        items.push({ id: `li:edu:${slug(l)}`, section: "EDUCATION", title: l, detail: "Education", line: l.replace(/\s*·\s*\(/, " (") , skills: [], include: true, weight: 5 }),
      );
    if (s.kind === "SUMMARY") {
      const summary = lines.join(" ");
      if (summary.length > 30)
        items.push({ id: "li:summary", section: "SUMMARY", title: "About section", detail: summary.slice(0, 90) + "…", line: summary, skills: [...findSkills(summary)], include: false, reason: "LinkedIn summaries are usually too long for a one-page resume", weight: 0 });
    }
  }
  // The headline sits right under the name in the header block.
  const headline = clean.split("\n").find((l, i, all) => i > 0 && all[i - 1] === parsed.contact.name && l.length > 10);
  if (headline)
    items.push({ id: "li:headline", section: "SUMMARY", title: headline, detail: "Headline", line: headline, skills: [], include: false, reason: "Headlines don't belong on a resume", weight: 0 });
  return items;
}
