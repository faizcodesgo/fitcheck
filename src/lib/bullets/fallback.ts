/** Weak openers and the stronger verb that keeps the same claim. Mapped conservatively: "Helped" never becomes "Led". */
const OPENERS: [RegExp, string][] = [
  [/^responsible for (developing|building|creating)\s+/i, "Built "],
  [/^responsible for (managing|handling|maintaining)\s+/i, "Managed "],
  [/^responsible for\s+/i, "Handled "],
  [/^worked on (developing|building|creating)\s+/i, "Built "],
  [/^worked on\s+/i, "Worked on "],
  [/^helped (to )?(build|develop|create)\s+/i, "Contributed to building "],
  [/^helped( with| to)?\s+/i, "Contributed to "],
  [/^assisted (in|with)\s+/i, "Supported "],
  [/^involved in\s+/i, "Contributed to "],
  [/^participated in\s+/i, "Took part in "],
  [/^tasked with\s+/i, "Handled "],
  [/^was part of\s+/i, "Contributed to "],
  [/^did\s+/i, "Carried out "],
  [/^made\s+/i, "Built "],
];

export interface FallbackRewrite {
  rewrite: string;
  why: string;
}

/**
 * Used when the model is unavailable or its rewrite broke the no-fabrication rule. It only swaps a
 * weak opener and adds a result blank, so it can't invent anything.
 */
export function fallbackRewrite(original: string): FallbackRewrite | null {
  const text = original.trim().replace(/\.$/, "");
  let rewrite = text;
  let changedOpener = false;
  for (const [re, verb] of OPENERS) {
    if (re.test(rewrite)) {
      rewrite = rewrite.replace(re, verb);
      changedOpener = verb.trim().toLowerCase() !== text.split(/\s+/)[0]?.toLowerCase();
      break;
    }
  }
  const hasResult = /\d/.test(text) || /\b(result|reduc|improv|increas|cut|sav|grew|faster)\w*/i.test(text);
  if (!changedOpener && hasResult) return null;
  if (!hasResult) rewrite = `${rewrite}, [result: what changed and by how much]`;
  const why = [changedOpener && "starts with a clear action verb", !hasResult && "adds a blank for the result, which only you can fill"]
    .filter(Boolean)
    .join(" and ");
  return { rewrite: `${rewrite}.`, why: `This version ${why}.` };
}
