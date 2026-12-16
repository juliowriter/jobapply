# Document Generation Overview

How AI-generated resumes and cover letters are created. Reference when modifying generation prompts, PDF output, or document management.

---

## Generation Flow

1. User clicks "Generate Resume" or "Generate Cover Letter" on a job listing
2. `POST /api/documents/generate` called with `jobListingId` and `docType`
3. Input validated (`docType` must be `resume` or `cover_letter`, `customInstructions` capped at 5,000 chars) and the job listing must belong to the user — **before** any credits are charged
4. Credits checked and deducted (2 per document); everything after this point is inside one try/refund
5. Application created if none exists (sets status to "interested"; a concurrent duplicate insert is tolerated)
6. Full profile data loaded: skills, experience, education, languages, professional summary
7. Claude API called with detailed prompt (see "Model & API call")
8. Response body sanitized and wrapped in ATS-friendly HTML (`buildSafeDocumentHtml()`)
8. Stored in `generated_documents` table
9. Previous versions deactivated (`isActive = false`)
10. Application status updated to `resume_generated`

---

## AI Prompts

### Resume Prompt

- Includes: user's profile, all skills, work experience with achievements/technologies, education, languages
- Includes: full job description + requirements (the target job `title` is reused on the resume itself — see layout below)
- **Key rule**: Only list skills, technologies, and languages the candidate actually has. Do not invent or embellish.
- Output: ATS-optimized HTML resume
- Optional: `customInstructions` from user injected into prompt

**Resume layout (enforced by the prompt in `buildResumePrompt`):**

1. Name (`<h1>`)
2. Contact paragraph — email, phone, location, LinkedIn
3. Centered bold "Applying for: <Target Job Title>" line — pulled from `jobData.title`, rendered as `<p style="text-align:center"><strong>Applying for: …</strong></p>`
4. **Professional Summary** (`<h2>`) — rewritten to address the job
5. **Professional Experience** — reordered/rephrased to highlight relevant achievements
6. **Education**
7. **Core Skills** — strict subset of profile skills (renamed from "Core Competencies"; moved here from above Experience)
8. **Languages** — formatted as `Language Name (Level)` e.g. "English (Fluent)". Section is **omitted entirely** when the user has no languages on file. Parentheses (not em dash) are used because the post-processor strips em dashes — see below.

### Cover Letter Prompt

- Same profile data as resume
- **Key difference**: May mention transferable skills for requirements the candidate doesn't fully meet
- Output: Professional HTML cover letter
- Optional: `customInstructions` from user

### Post-Processing

- Code fences (```` ```html ````) stripped if the model adds them
- Em-dash handling (avoids AI-writing detection patterns): digit ranges `2019—2021` → `2019–2021`; other `—` (with surrounding spaces) → `", "`. Both prompts also tell the model not to use em dashes.
- HTML wrapping: `sanitizeDocumentBody()` then `wrapDocumentHtml()` (`src/lib/document-html.ts`) — full HTML document with server-side CSS for ATS compatibility

### Model & API call

- `client.beta.messages.create` with `model: "claude-sonnet-5-5"`, `max_tokens: 16000`, `output_config: { effort: "medium" }`; `thinking` omitted (adaptive — `disabled` is rejected on this model)
- Server-side refusal fallback: `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`
- The first `type: "text"` block is used (not `content[0]`, which may be a thinking block)
- `stop_reason` `refusal` or `max_tokens`, or an empty text block → treated as failure, credits refunded, user-friendly message
- Client: `maxRetries: 3` (SDK retries 408/409/429/5xx incl. 529), `timeout: 180s`; nginx allows 300s on this route
- `modelUsed` stores `response.model`
- Errors returned to the client are generic (no raw SDK/DB messages)

---

## PDF Generation

**File**: `src/app/api/documents/[id]/pdf/route.ts`

Uses Puppeteer Core with Chromium to convert HTML to PDF:

1. Optionally updates `contentHtml` if provided in request body — always passed through `buildSafeDocumentHtml()` (sanitized body, server CSS; a client-supplied `<head>`/`<style>` is discarded)
2. Launches headless Chromium via `withBrowser()` (`src/lib/browser.ts`, max 2 concurrent, queued up to 60s)
3. Renders with **JavaScript disabled** and request interception that aborts everything except `data:`/`about:blank` (no SSRF through `<iframe>`, `<img>`, CSS `url()`), 20s `setContent` timeout
4. Generates a Letter-size PDF into `storage/resumes/{docType}-{id}-{timestamp}.pdf`
5. Updates `pdfPath` (file name) and deletes the previous render
6. Returns `{ pdfPath: "/api/documents/{id}/pdf?v=..." }`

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
