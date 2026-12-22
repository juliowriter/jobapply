/**
 * Truth check for generated documents: everything the AI writes is compared
 * with what the candidate actually told us. Pure functions, no I/O.
 */

export interface MatchReport {
  matched: string[];
  missing: string[];
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .replace(/\.(?=\s|$)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const singular = (word: string) => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word);

/** Whole-word, plural-insensitive search for a term ("REST API" is in "REST APIs"). */
export function mentions(text: string, term: string): boolean {
  const needle = normalize(term).split(" ").map(singular).join(" ");
  if (!needle) return false;
  return ` ${normalize(text).split(" ").map(singular).join(" ")} `.includes(` ${needle} `);
}

/** Keep only skills the candidate has: listed ones, or ones their own text mentions. */
export function keepKnownSkills(proposed: string[], source: string): string[] {
  const seen = new Set<string>();
  return proposed.filter((skill) => {
    const key = normalize(skill);
    if (!key || seen.has(key) || !mentions(source, skill)) return false;
    seen.add(key);
    return true;
  });
}

const SCALE: Record<string, number> = {
  k: 1e3, thousand: 1e3, m: 1e6, mm: 1e6, million: 1e6, b: 1e9, billion: 1e9,
};

/** Numeric values in a text, with "50K", "50,000" and "50 thousand" being equal. */
function numbersIn(text: string): { raw: string; value: number }[] {
  const out: { raw: string; value: number }[] = [];
  // Digits inside a word (S3, OAuth2, K8s, H1) are names, not claims
  const re = /(?<![\p{L}\d.,-])\$?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s?(k|mm|m|b|thousand|million|billion)(?![\p{L}\d]))?(?!\p{L}{3,}\d)/giu;
  for (const m of Array.from(text.matchAll(re))) {
    const base = parseFloat(m[1].replace(/,/g, ""));
    out.push({ raw: m[0].trim(), value: base * (m[2] ? SCALE[m[2].toLowerCase()] : 1) });
  }
  return out;
}

/** Numbers in `text` that appear nowhere in `source`. */
export function unsupportedNumbers(text: string, source: string): string[] {
  // Ranges and dates ("2016-2023", "2016-08-01") must be split into their parts on both sides
  const split = (t: string) => t.replace(/(\d)\s*[-/\u2010-\u2015]\s*(?=\d)/g, "$1 ");
  const known = new Set(numbersIn(split(source)).map((n) => n.value));
  return Array.from(new Set(numbersIn(split(text)).filter((n) => !known.has(n.value)).map((n) => n.raw)));
}

/** Job terms the text claims although the candidate's own data never mentions them. */
export function unsupportedTerms(text: string, source: string, jobTerms: string[]): string[] {
  return jobTerms.filter((term) => mentions(text, term) && !mentions(source, term));
}

/** Which of the posting's keywords the document contains. */
export function buildMatchReport(documentText: string, keywords: string[]): MatchReport {
  const report: MatchReport = { matched: [], missing: [] };
  for (const keyword of keywords) {
    (mentions(documentText, keyword) ? report.matched : report.missing).push(keyword);
  }
  return report;
}
