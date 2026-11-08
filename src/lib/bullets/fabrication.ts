import { skillLabel } from "@/lib/skills/dictionary";
import { findSkills } from "@/lib/skills/normalise";

/** Square-bracket blanks the student fills in: [X%], [N users], [what you changed]. */
export const PLACEHOLDER = /\[[^\]\n]{1,40}\]/g;

export function placeholdersIn(text: string): string[] {
  return text.match(PLACEHOLDER) ?? [];
}

function withoutPlaceholders(text: string): string {
  return text.replace(PLACEHOLDER, " ");
}

/** Numbers as written, normalised so "1,200" equals "1200" and "40 %" equals "40%". */
function numbersIn(text: string): Set<string> {
  const found = withoutPlaceholders(text).match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  return new Set(found.map((n) => n.replace(/,/g, "")));
}

const NUMBER_WORDS = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|lakh|crore|million|dozen|doubl(?:e|ed|es|ing)|tripl(?:e|ed|es|ing)|halv(?:e|ed|es|ing))\b/gi;

function numberWords(text: string): Set<string> {
  return new Set((withoutPlaceholders(text).match(NUMBER_WORDS) ?? []).map((w) => w.toLowerCase()));
}

export interface FabricationCheck {
  ok: boolean;
  newSkills: string[];
  newNumbers: string[];
}

/**
 * The no-fabrication rule. A rewrite may reword, reorder and add [placeholders], but every skill
 * and every number in it must already be in the original bullet. Checked on the server for every
 * suggestion, and again when the student accepts one with their own filled-in numbers.
 */
export function checkRewrite(original: string, rewrite: string): FabricationCheck {
  const originalSkills = findSkills(original);
  const newSkills = [...findSkills(withoutPlaceholders(rewrite))].filter((k) => !originalSkills.has(k)).map(skillLabel);
  const originalNumbers = numbersIn(original);
  const originalWords = numberWords(original);
  const newNumbers = [
    ...[...numbersIn(rewrite)].filter((n) => !originalNumbers.has(n)),
    ...[...numberWords(rewrite)].filter((w) => !originalWords.has(w)),
  ];
  return { ok: newSkills.length === 0 && newNumbers.length === 0, newSkills, newNumbers };
}

/**
 * When the student fills placeholders, their values are theirs to vouch for. Only the text outside
 * the blanks is held to the rule, so a filled "[X%]" becoming "40%" is allowed.
 */
export function fillPlaceholders(rewrite: string, values: readonly string[]): string {
  let i = 0;
  return rewrite.replace(PLACEHOLDER, (m) => {
    const v = values[i++]?.trim();
    return v ? v : m;
  });
}
