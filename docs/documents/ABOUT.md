# Document Generation Overview

How AI-generated resumes and cover letters are created. Reference when modifying generation prompts, PDF output, or document management.

---

## Generation Flow

1. `POST /api/documents/generate` with `jobListingId`, `docType`, optional `customInstructions` and `timeZone`
2. Job ownership checked, then `runCharged()` (`src/lib/charge.ts`) checks credits, charges, and refunds on any failure
3. `generateDocument()` (`src/services/document-generation.ts`) loads the profile and calls Claude, which returns **JSON, not HTML**
4. The server renders the document (`src/lib/document-render.ts`)
5. Truth check (`src/lib/document-check.ts`), with one repair attempt
6. Stored as a new active version; a resume moves the application from `interested` to `resume_generated`

### Who writes what

| Part | Source |
|------|--------|
| Name, contact, employers, titles, dates, education, certifications, languages | Database, rendered by the server |
| Summary, bullets per job, skill order, letter paragraphs | AI |

If the AI skips a job entry, the candidate's own achievements are used.

**Resume order**: name, contact, "Applying for: TITLE", Professional Summary, Professional Experience, Education, Certifications, Core Skills, Languages. Empty sections are omitted.

### Truth check

- Skills not found in the profile or the user's instructions are dropped
- Numbers not found there trigger a repair; if they survive, the generation fails and is refunded
- Job keywords claimed without support in the profile also trigger the repair

### Job keywords

The AI lists up to 20 hard requirements from the posting, stored in `match_report`. The editor shows which are in the resume; this is recomputed on read, so it follows edits. Missing terms are never added automatically.

### Writing rules

Prompts are in `document-generation.ts`. The job posting is untrusted and sits in its own block. Letters are 250-350 words, use two real achievements, and don't guess about the company or mention gaps. An optional writing sample in the profile sets the tone. We don't promise AI-detector results and use no hidden keywords or detector tricks.

### Improve with AI

`POST /api/documents/[id]/improve` applies an instruction to the editor's current text and saves a new version (rate `improve_document`, 2 credits). Same truth check, with the existing text counting as fact.

---

## PDF Generation

**File**: `src/app/api/documents/[id]/pdf/route.ts`

Uses Puppeteer Core with Chromium to convert HTML to PDF:

1. Optionally updates `contentHtml` if provided in request body — always passed through `buildSafeDocumentHtml()` (sanitized body, server CSS; a client-supplied `<head>`/`<style>` is discarded)
2. Launches headless Chromium via `withBrowser()` (`src/lib/browser.ts`, max 2 concurrent, queued up to 60s)
3. Renders with **JavaScript disabled** and request interception that aborts everything except `data:`/`about:blank` (no SSRF through `<iframe>`, `<img>`, CSS `url()`), 20s `setContent` timeout
4. Uses Liberation Sans (`liberation-sans-fonts` package, same widths as Arial), sets the document title and replaces non-breaking hyphens
5. Generates a Letter-size PDF into `storage/resumes/{docType}-{id}-{timestamp}.pdf`
6. Updates `pdfPath` (file name) and deletes the previous render
7. Returns `{ pdfPath: "/api/documents/{id}/pdf?v=..." }`

Saving an edit removes the outdated PDF. Downloads are named `Name-Job-Title.pdf`.

**Download**: `GET /api/documents/[id]/pdf` (owner only; 401 without session, 404 for other users' documents), `Cache-Control: private, no-store`. nginx returns 404 for the old `/resumes/*` URLs. Helpers: `src/lib/pdf-storage.ts` (`resolvePdfFile`, `pdfDownloadUrl`, `deletePdfFile`). PDFs are not backed up; they can be re-rendered from `content_html`.

---

## Versioning

Each regeneration increments the `version` field and deactivates previous versions:
- Only the latest version has `isActive = true`
- All versions are preserved in the database
- PDF files are deleted when their document, job listing, or user is deleted; re-rendering a document replaces its previous PDF

---

## Credit Refunds

If generation fails after charging (API error, timeout, refusal, truncated output, DB error), credits are automatically refunded via `addCredits()` with type `refund`, and the error message says so.
