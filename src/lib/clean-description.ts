/**
 * Cleans up garbage from job descriptions — empty list items, whitespace blocks,
 * website chrome (nav, footers, cookie notices), and boilerplate text.
 * Applied at storage time so all sources benefit.
 */

const BOILERPLATE_PATTERNS = [
  /^\s*©\s*\d{4}/i,
  /cookie[- ]?(einstellung|settings?|policy|notice|preferences)/i,
  /^(privacy policy|terms of (use|service)|impressum|datenschutz)\s*$/i,
  /^\s*(all rights reserved|powered by)\b/i,
  /^\s*(home|about us?|contact|careers|blog|press|sign in|log in|join now)\s*$/i,
  /^\s*sitemap\s*$/i,
];

export function cleanDescriptionText(text: string): string {
  if (!text) return text;
  const original = text;

  // Remove empty list items (lines that are just a bullet with no content)
  text = text.replace(/^\s*[-•*]\s*$/gm, "");

  // Remove boilerplate lines
  const lines = text.split("\n");
  const cleaned: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && BOILERPLATE_PATTERNS.some((p) => p.test(trimmed))) continue;
    cleaned.push(line);
  }
  text = cleaned.join("\n");

  // Collapse sequences of 3+ consecutive short lines (< 5 chars) into one blank line
  // These are typically artifacts from stripped navigation menus
  text = text.replace(/(\n[^\S\n]{0,4}\S{0,4}[^\S\n]*){3,}/g, (match) => {
    // Only collapse if the lines are genuinely short/empty
    const seqLines = match.split("\n").filter((l) => l.trim().length > 0);
    if (seqLines.length >= 3 && seqLines.every((l) => l.trim().length < 5)) {
      return "\n";
    }
    return match;
  });

  // Collapse 3+ consecutive newlines to 2
  text = text.replace(/\n{3,}/g, "\n\n");
  text = text.trim();

  // Safety valve: don't over-clean
  if (text.length < 50 && original.length > 200) return original;

  return text;
}

export function cleanDescriptionHtml(html: string): string {
  if (!html) return html;

  // Remove empty <li> elements (truly empty, dash-only, nbsp-only)
  html = html.replace(/<li[^>]*>\s*<\/li>/gi, "");
  html = html.replace(/<li[^>]*>\s*[-•]\s*<\/li>/gi, "");
  html = html.replace(/<li[^>]*>\s*(&nbsp;\s*)*<\/li>/gi, "");

  // Remove empty <p> and <div> elements
  html = html.replace(/<p[^>]*>\s*(&nbsp;\s*)*<\/p>/gi, "");
  html = html.replace(/<div[^>]*>\s*(&nbsp;\s*)*<\/div>/gi, "");

  // Collapse 3+ consecutive <br> tags to 2
  html = html.replace(/(<br\s*\/?\s*>\s*){3,}/gi, "<br><br>");

  return html.trim();
}
