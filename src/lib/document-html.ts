import { RESUME_CSS } from "@/lib/resume-style";
import { sanitizeDocumentBody } from "@/lib/sanitize";
import { decodeHtmlEntities } from "@/lib/html-entities";

/**
 * Generated documents are stored as full HTML documents. The <head>/<style>
 * is always produced here on the server; only the sanitized body content
 * ever comes from the AI or the user's edits.
 */

export type DocType = "resume" | "cover_letter" | "interview_prep";

const COVER_LETTER_CSS = `
  @page { size: Letter; margin: 1in; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.4; color: #1a1a1a; max-width: 6.5in; margin: 0 auto; }
  h1 { font-size: 14pt; margin: 0 0 12pt 0; }
  p { margin: 0 0 10pt 0; }
`;

export function extractBodyContent(html: string): string {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return bodyMatch ? bodyMatch[1] : html;
}

export function wrapDocumentHtml(bodyContent: string, docType: DocType, title = ""): string {
  const css = docType === "resume" ? RESUME_CSS : COVER_LETTER_CSS;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${title.replace(/[<>&]/g, " ")}</title>
<style>
${css}
</style>
</head>
<body>
${bodyContent}
</body>
</html>`;
}

/** Sanitize any (possibly full-document) HTML and rewrap with server-side CSS. */
export function buildSafeDocumentHtml(html: string, docType: DocType, title?: string): string {
  // Non-breaking and soft hyphens split words (and phone numbers) in ATS parsers
  const body = sanitizeDocumentBody(extractBodyContent(html)).replace(/[\u2010\u2011]/g, "-").replace(/[\u00AD\u200B\uFEFF]/g, "");
  return wrapDocumentHtml(body, docType, title);
}

/** Plain text of a document, one line per block element. */
export function documentHtmlToText(html: string): string {
  return decodeHtmlEntities(
    sanitizeDocumentBody(extractBodyContent(html))
      .replace(/\s+/g, " ") // source line breaks are not line breaks in HTML
      .replace(/<li[^>]*>/gi, "- ")
      .replace(/<br\s*\/?>|<hr\s*\/?>|<\/(p|h[1-6]|li|div)>/gi, "\n")
      .replace(/<[^>]*>/g, "")
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}
