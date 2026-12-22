/**
 * Decodes HTML entities in a string.
 * Handles hex (&#x2F;), decimal (&#47;), and common named entities.
 */

const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "–",
  "&mdash;": "—",
  "&lsquo;": "\u2018",
  "&rsquo;": "\u2019",
  "&ldquo;": "\u201C",
  "&rdquo;": "\u201D",
  "&bull;": "\u2022",
  "&hellip;": "\u2026",
  "&trade;": "\u2122",
  "&copy;": "\u00A9",
  "&reg;": "\u00AE",
};

/** Invalid code points in scraped HTML would make fromCodePoint throw */
function fromCode(code: number): string {
  return code <= 0x10ffff ? String.fromCodePoint(code) : "";
}

export function decodeHtmlEntities(text: string): string {
  if (!text) return text;

  return text
    // Hex entities: &#x2F; &#x27; etc.
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => fromCode(parseInt(hex, 16)))
    // Decimal entities: &#47; &#39; etc.
    .replace(/&#(\d+);/g, (_, dec) => fromCode(parseInt(dec, 10)))
    // Named entities
    .replace(/&[a-zA-Z]+;/g, (entity) => NAMED_ENTITIES[entity.toLowerCase()] ?? entity);
}
