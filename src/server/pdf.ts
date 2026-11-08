import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type { BuiltResume } from "@/lib/builder/assemble";

const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 50;
const INK = rgb(0.1, 0.1, 0.09);
const MUTED = rgb(0.34, 0.33, 0.29);

/** The standard PDF fonts only cover Latin-1-ish characters; anything else is swapped or dropped. */
function sanitiser(font: PDFFont) {
  const allowed = new Set(font.getCharacterSet());
  const swaps: Record<string, string> = { "→": "->", "↳": "-", "✓": "", "★": "*", "₹": "Rs ", "—": "-", "–": "-", " ": " " };
  return (text: string) =>
    [...text]
      .map((ch) => swaps[ch] ?? ch)
      .join("")
      .split("")
      .filter((ch) => allowed.has(ch.codePointAt(0)!))
      .join("");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Renders a single-column, text-only PDF: the layout every ATS parses cleanly. */
export async function renderResumePdf(resume: BuiltResume): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${resume.contact.name ?? "Resume"} - resume`);
  doc.setProducer("FitCheck");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const clean = sanitiser(regular);
  const width = A4.w - MARGIN * 2;

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - MARGIN;
  const ensure = (needed: number) => {
    if (y - needed < MARGIN) {
      page = doc.addPage([A4.w, A4.h]);
      y = A4.h - MARGIN;
    }
  };
  const write = (text: string, opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) => {
    const font = opts.font ?? regular;
    const size = opts.size ?? 10;
    const indent = opts.indent ?? 0;
    for (const l of wrap(clean(text), font, size, width - indent)) {
      ensure(size + 3);
      y -= size + 3;
      page.drawText(l, { x: MARGIN + indent, y, size, font, color: opts.color ?? INK });
    }
    y -= opts.gap ?? 0;
  };

  write(resume.contact.name ?? "Your name", { font: bold, size: 18, gap: 2 });
  const c = resume.contact;
  write([c.email, c.phone, c.linkedin, c.github, c.website].filter(Boolean).join("  |  "), { size: 9, color: MUTED, gap: 6 });

  for (const s of resume.sections) {
    ensure(40);
    y -= 8;
    write(s.heading.toUpperCase(), { font: bold, size: 10.5 });
    y -= 3;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: A4.w - MARGIN, y }, thickness: 0.7, color: INK });
    y -= 2;
    for (const l of s.lines) {
      if (l.bullet) {
        ensure(13);
        page.drawText("•", { x: MARGIN + 2, y: y - 13, size: 10, font: regular, color: INK });
        write(l.text, { indent: 12, gap: 1 });
      } else write(l.text, { gap: 1 });
    }
  }
  return doc.save();
}
