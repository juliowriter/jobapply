/**
 * Resume CSS shared by the generate API, the PDF re-render API, and the in-app editor.
 * Sized to match the reference docx layout (compact 10pt body, larger name, section
 * headers in caps with a rule, distinct job-title hierarchy).
 */
export const RESUME_CSS = `
  @page { size: Letter; margin: 0.45in 0.55in; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; line-height: 1.3; color: #1a1a1a; max-width: 7.4in; margin: 0 auto; }

  h1 { font-size: 22pt; font-weight: 700; margin: 0 0 2pt 0; color: #111; letter-spacing: 0.2pt; text-align: center; }
  h1 + p { font-size: 9.5pt; color: #444; margin: 0 0 2pt 0; text-align: center; }

  h2 {
    font-size: 11pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6pt;
    margin: 12pt 0 4pt 0; padding-bottom: 2pt; border-bottom: 0.75pt solid #333; color: #1a1a1a;
  }
  h2:first-of-type { margin-top: 8pt; }

  h3 { font-size: 11pt; font-weight: 700; margin: 7pt 0 1pt 0; color: #1a1a1a; }
  h3 + p { font-size: 9.5pt; color: #444; margin: 0 0 3pt 0; }

  p { margin: 0 0 4pt 0; }
  p[style*="text-align:center"] { font-size: 10pt; color: #333; margin: 4pt 0 6pt 0; font-weight: 600; }

  ul { margin: 1pt 0 6pt 0; padding-left: 16pt; }
  li { margin-bottom: 2pt; }

  hr { border: none; border-top: 0.5pt solid #ccc; margin: 6pt 0; }
  strong { font-weight: 700; }
  a { color: inherit; text-decoration: underline; }
`;
