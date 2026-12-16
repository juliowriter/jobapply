/**
 * Fix common PDF text extraction issues — ligature misreadings
 * and Unicode normalization.
 *
 * PDF fonts encode character pairs as single glyphs (ligatures).
 * pdf-parse sometimes decodes these to wrong Unicode characters.
 */
export function fixPdfText(text: string): string {
  let fixed = text
    // Known PDF ligature misreadings (font-specific)
    .replace(/Ɵ/g, "ti")   // U+019F — common "ti" ligature misread
    .replace(/ơ/g, "ti")   // U+01A1 — variant
    .replace(/Ɵ/g, "ti");  // ensure both cases

  // NFKC normalization decomposes standard Unicode ligatures:
  // ﬁ→fi, ﬂ→fl, ﬃ→ffi, ﬄ→ffl, ﬅ→st, ﬆ→st
  // Also normalizes other compatibility characters
  fixed = fixed.normalize("NFKC");

  return fixed;
}
