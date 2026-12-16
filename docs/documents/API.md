# Documents API

All document-related endpoints. Reference when building document management features.

---

## GET `/api/documents`

**Auth**: requireAuth

**Response**: Array of documents with `id, docType, version, isActive, pdfPath, modelUsed, createdAt, jobTitle, company`. `pdfPath` is the authenticated download URL (`/api/documents/{id}/pdf?v=...`) or null.

Joins with applications and job_listings for display data. Ordered by `createdAt DESC`.

---

## GET `/api/documents/[id]`

**Auth**: requireAuth

**Response**: Full document with `contentHtml, contentText, pdfPath, version, isActive, jobTitle, company`. `contentHtml` is re-sanitized on output (covers rows stored before sanitizing existed); `pdfPath` is the download URL.

---

## PATCH `/api/documents/[id]`

**Auth**: requireAuth

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `contentHtml` | string | Yes | Updated HTML content (max 500,000 chars; 413 if larger) |

Stored as `buildSafeDocumentHtml(contentHtml, docType)`: body sanitized, `<head>`/CSS regenerated server-side.

---

## DELETE `/api/documents/[id]`

**Auth**: requireAuth

Deletes the PDF file from `storage/resumes/` (if any) and the database record.

---

## POST `/api/documents/[id]/pdf`

**Auth**: requireAuth

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `contentHtml` | string | No | Update content before PDF generation |

**Response**: `{ pdfPath }` (e.g., `/api/documents/123/pdf?v=resume-123-1700000000`)

Rendered with JS disabled and all non-`data:` requests blocked. Errors: 404 (not owner / invalid id), 500 generic "PDF generation failed".

---

## GET `/api/documents/[id]/pdf`

**Auth**: requireAuth (owner only)

Streams the stored PDF (`Content-Type: application/pdf`, `inline`, `Cache-Control: private, no-store`). 404 if the document isn't the caller's or has no PDF.

---

## POST `/api/documents/generate`

**Auth**: requireAuth
**Credits**: 2 per resume, 2 per cover letter

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `jobListingId` | int | Yes | Target job |
| `docType` | string | Yes | `resume` or `cover_letter` |
| `customInstructions` | string | No | Additional prompt instructions |

**Response**: `{ id, version }`

Validates input and job ownership (404 for other users' listings) before charging. Creates application if needed. Model: `claude-sonnet-5-5` with server-side refusal fallback. Refunds credits on any failure after charging.

**Errors**: 400 (invalid body/docType), 402 (insufficient credits), 403 (blocked), 404 (job not found), 502 (refusal / truncated / empty output), 503 (AI busy), 500 (other) — messages note when credits were refunded.
