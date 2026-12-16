import { RESUME_CSS } from "@/lib/resume-style";
import { sanitizeDocumentBody } from "@/lib/sanitize";

/**
 * Generated documents are stored as full HTML documents. The <head>/<style>
 * is always produced here on the server; only the sanitized body content
 * ever comes from the AI or the user's edits.
 */

export type DocType = "resume" | "cover_letter" | "interview_prep";

const COVER_LETTER_CSS = `
  @page { size: Letter; margin: 1in; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.6; color: #1a1a1a; max-width: 6.5in; margin: 0 auto; }
  h1 { font-size: 14pt; margin: 0 0 12pt 0; }
  p { margin: 0 0 12pt 0; }
`;

export function extractBodyContent(html: string): string {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return bodyMatch ? bodyMatch[1] : html;
}

export function wrapDocumentHtml(bodyContent: string, docType: DocType): string {
  const css = docType === "resume" ? RESUME_CSS : COVER_LETTER_CSS;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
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
export function buildSafeDocumentHtml(html: string, docType: DocType): string {
  return wrapDocumentHtml(sanitizeDocumentBody(extractBodyContent(html)), docType);
}
