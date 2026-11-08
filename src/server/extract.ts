import mammoth from "mammoth";
import { extractLinks, extractTextItems, getDocumentProxy } from "unpdf";
import type { FileFacts } from "@/lib/resume/ats";
import { HttpError } from "./errors";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface ExtractedFile {
  text: string;
  facts: FileFacts;
  /** Hyperlinks embedded in a PDF (LinkedIn icons often hide the URL here). */
  links: string[];
}

interface Positioned {
  str: string;
  x: number;
  y: number;
  fontSize: number;
}

/** Text items sharing a baseline become one line, left to right, the way an ATS reads the page. */
function groupIntoLines(items: Positioned[]): string[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Positioned[][] = [];
  for (const item of sorted) {
    const current = lines[lines.length - 1];
    const tolerance = Math.max(2, (item.fontSize || 10) * 0.5);
    if (current && Math.abs(current[0]!.y - item.y) <= tolerance) current.push(item);
    else lines.push([item]);
  }
  return lines.map((line) =>
    line
      .sort((a, b) => a.x - b.x)
      .map((i) => i.str.trim())
      .join(" "),
  );
}

async function fromPdf(data: Uint8Array): Promise<ExtractedFile> {
  let doc;
  try {
    doc = await getDocumentProxy(data);
  } catch (err) {
    if (err instanceof Error && err.name === "PasswordException") throw new HttpError(422, "This PDF is password protected. Save a copy without a password and upload that.");
    throw new HttpError(422, "That PDF couldn't be opened. It may be damaged; try exporting it again.");
  }
  try {
    const { items } = await extractTextItems(doc);
    const lines = items.flatMap((page) => [...groupIntoLines(page.filter((i) => i.str.trim() !== "")), ""]);
    const links = await extractLinks(doc).then((r) => r.links.flat()).catch(() => [] as string[]);
    return { text: lines.join("\n"), facts: { kind: "PDF", bytes: data.byteLength, pages: doc.numPages }, links };
  } finally {
    await doc.loadingTask.destroy();
  }
}

async function fromDocx(data: Uint8Array): Promise<ExtractedFile> {
  const buffer = Buffer.from(data);
  try {
    const [{ value: text }, { value: html }] = await Promise.all([mammoth.extractRawText({ buffer }), mammoth.convertToHtml({ buffer })]);
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!).filter((u) => /^https?:/.test(u));
    return {
      text,
      facts: { kind: "DOCX", bytes: data.byteLength, pages: null, hasTables: /<table/i.test(html), hasImages: /<img/i.test(html) },
      links,
    };
  } catch {
    throw new HttpError(422, "That Word file couldn't be read. Save it again as .docx (not .doc) and retry.");
  }
}

function sniff(data: Uint8Array): "PDF" | "DOCX" | null {
  if (data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46) return "PDF";
  if (data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04) return "DOCX";
  return null;
}

/** Reads a resume upload in memory. The file itself is never stored, only the extracted text. */
export async function extractResumeFile(file: File): Promise<ExtractedFile> {
  if (file.size === 0) throw new HttpError(400, "That file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new HttpError(413, "Resumes must be under 5 MB.");
  const data = new Uint8Array(await file.arrayBuffer());
  // The extension can lie; the first bytes can't.
  const kind = sniff(data);
  if (!kind) throw new HttpError(415, "Upload a PDF or a Word (.docx) file. Old .doc files and images can't be read.");
  return kind === "PDF" ? fromPdf(data) : fromDocx(data);
}
