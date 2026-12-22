# Job Search API

All jobs-related API endpoints. Reference when building job search features or integrating with the frontend.

---

## GET `/api/jobs`

**Auth**: requireAuth

List jobs with filtering, sorting, and pagination.

| Query Parameter | Type | Default | Description |
|----------------|------|---------|-------------|
| `page` | int | 1 | Page number (min 1) |
| `limit` | int | 50 | Results per page (1-100; invalid values fall back to the default) |
| `search` | string | | Search title/company (max 200 chars) |
| `workType` | string | | `remote\|hybrid\|onsite\|unknown` |
| `source` | string | | Filter by source |
| `showHidden` | boolean | false | Include hidden jobs |
| `hasApplication` | boolean | | Only jobs with applications |
| `appliedOnly` | boolean | | Only "applied" status |
| `hideApplied` | boolean | | Exclude applied jobs |
| `sortBy` | string | `discovered_at` | `discovered_at\|match_score\|posted_at` |
| `sortOrder` | string | `desc` | `asc\|desc` |

**Response**: `{ jobs[], total, page, totalPages }`

Each job includes: `id, title, company, location, workType, discoveredAt, matchScore, requiredSkills, applicationStatus, applicationAppliedAt, publisher`

---

## POST `/api/jobs`

**Auth**: requireAuth
**Credits**: 2 for URL/file import, 0 for manual entry

Three modes:

### Mode A: URL Import
```json
{ "url": "https://example.com/job" }
```
Fetches page → one `MODELS.jobImport` call extracts all fields and the description → creates listing.

The URL must pass `assertPublicHttpUrl()` (`src/lib/safe-url.ts`): http(s) only, ports 80/443/8080/8443, no credentials, no localhost/`.local`/`.internal`, and every resolved IP must be public (loopback, private, link-local/metadata, CGNAT, etc. blocked, IPv4 and IPv6). Redirects are followed manually and re-checked per hop; the Puppeteer fallback aborts any request that fails the guard (this also blocks `file://`). Rejected URLs → 400 "That URL can't be imported...". AI-extracted enum/salary/skills fields are allow-listed before insert. nginx allows 240s on `POST /api/jobs`.

### Mode B: Manual Entry
```json
{ "title": "Engineer", "description": "Job details...", "company": "Acme", "url": "..." }
```
Free, no AI. `title` and `description` required.

### Mode C: File Upload
`multipart/form-data` with `file` field. Supports PDF (via pdf-parse) and TXT. Max 5MB.

**Response** (201): `{ job: { id, title, company, source } }`
**On duplicate** (409): `{ error, duplicate: true }`

Credits refunded on AI extraction failure.

---

## GET `/api/jobs/[id]`

**Auth**: requireAuth

**Response**: Full job object with `application` (null or joined application data) and `publisher`.

---

## PATCH `/api/jobs/[id]`

**Auth**: requireAuth

| Parameter | Type | Description |
|-----------|------|-------------|
| `isHidden` | boolean | Show/hide job |
| `dismissReason` | string | Reason for hiding (fed to AI Judge for learning) |

Unhiding a job clears the dismiss reason.

---

## DELETE `/api/jobs/[id]`

**Auth**: requireAuth

Cascading delete: removes related applications, events, and documents.

---

## POST `/api/jobs/search`

**Auth**: requireAuth
**Credits**: Pre-check requires 5 credits; actual cost is tiered (0-5)

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `searchConfigId` | int | Yes | Which search config to run |

**Response**: `{ status: "started", searchConfigId }`

Fires background search asynchronously. Returns immediately. Checks account block status. The `running` claim is atomic; concurrent/double-clicked requests get 409 `{ error: "Search already running" }`.

---

## DELETE `/api/jobs/search`

**Auth**: requireAuth

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `searchConfigId` | int | Yes | Config to clear |

Clears search result and status.

---

## GET `/api/jobs/search/status`

**Auth**: requireAuth

| Query Parameter | Type | Description |
|----------------|------|-------------|
| `configId` | int | Specific config status |
| `all` | boolean | Status for all configs |

**Response**: Per-config status object with `configId, name, status, sources[], result`

A config marked `running` with no live search in this process (interrupted by a restart) is marked `failed` with "Search was interrupted. Please run it again."

---

## `/api/jobs/recheck`

**Auth**: requireAuth

- `POST`: judges recent jobs again with the current profile. Free, once per 10 minutes. 202 started, 409 already running, 429 too soon, 403 blocked
- `GET`: `{ status: "idle" | "running" | "failed" }` or `{ status: "completed", shown, hidden, unchecked }`. Kept in memory, so a restart resets it to `idle`

---

## GET `/api/jobs/missing-skills`

**Auth**: requireAuth

**Response**: `{ skills: { name, jobs }[] }`: must-haves missing from the profile in at least 2 jobs of the last 30 days, up to 15.

---

## GET `/api/jobs/dismiss-reasons`

**Auth**: requireAuth

**Response**: `{ reasons: string[] }` — Unique dismiss reasons from last 50 dismissed jobs.

---

## DELETE `/api/jobs/dismiss-reasons`

**Auth**: requireAuth

| Parameter | Type | Description |
|-----------|------|-------------|
| `reason` | string | Specific reason to clear (omit for all) |

---

## GET `/api/job-titles/suggestions`

**Auth**: requireAuth

| Query Parameter | Type | Required | Description |
|----------------|------|----------|-------------|
| `q` | string | Yes | Search query (min 2 chars) |
| `exclude` | string | No | Newline-separated titles to exclude |

**Response**: `{ suggestions: [{ title, group }] }` (max 50)

Uses `job_title_groups` table to suggest related titles.
