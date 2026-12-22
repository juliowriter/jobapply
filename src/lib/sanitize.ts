import sanitizeHtml from "sanitize-html";

/**
 * HTML sanitizers. Server-side only (sanitize-html pulls in postcss).
 *
 * - sanitizeJobHtml: third-party job descriptions (Himalayas, WWR, ...) shown
 *   with dangerouslySetInnerHTML. No scripts, handlers, styles, iframes, images.
 * - sanitizeDocumentBody: resume/cover-letter body HTML (AI output + user
 *   edits) that is rendered in the editor and in Chromium for PDF export.
 *   Inline styles are limited to a few layout properties with literal values,
 *   so nothing can trigger a network request (no url(), no @import).
 */

const SAFE_LINK_SCHEMES = ["http", "https", "mailto"];

export function sanitizeJobHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "div", "span",
      "ul", "ol", "li", "strong", "b", "em", "i", "u", "s", "blockquote",
      "pre", "code", "a", "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: SAFE_LINK_SCHEMES,
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer nofollow" },
      }),
    },
  });
}

const literal = /^[-#a-zA-Z0-9.%\s]+$/;

export function sanitizeDocumentBody(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "h1", "h2", "h3", "p", "br", "hr", "div", "span",
      "ul", "ol", "li", "strong", "b", "em", "i", "u",
    ],
    allowedAttributes: {
      "*": ["style"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|right|center|justify)$/],
        "font-weight": [/^(normal|bold|bolder|lighter|[1-9]00)$/],
        "font-style": [/^(normal|italic)$/],
        "text-decoration": [/^(none|underline|line-through)$/],
        "font-size": [literal],
        "margin": [literal],
        "margin-top": [literal],
        "margin-bottom": [literal],
        "margin-left": [literal],
        "margin-right": [literal],
        "padding-left": [literal],
      },
    },
    allowedSchemes: [],
  });
}
