/**
 * Word-boundary match for excluded keywords.
 * Substring `.includes()` over-matches: ".NET" hits any "...net..." run, "C#" hits "csharp" mentions
 * in passing, etc., which silently kills polyglot SE postings. We require each keyword to appear
 * as a standalone token, with `#`/`+`/`.` permitted inside the token so `c#`, `c++`, `.net` still match.
 */
export function hasExcluded(text: string, keywords: string[]): boolean {
  if (!keywords.length) return false;
  const lower = text.toLowerCase();
  return keywords.some((kw) => {
    const k = kw.toLowerCase().trim();
    if (!k) return false;
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9#+.-])${escaped}([^a-z0-9#+.-]|$)`, "i").test(lower);
  });
}
