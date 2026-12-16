# Job Search Sources

Integration details for each job source. Reference when debugging source-specific issues, modifying API calls, or adding new sources.

---

## JSearch (RapidAPI)

**File**: `src/services/job-search/sources/jsearch.ts`
**API**: RapidAPI JSearch endpoint
**API Key**: `JSEARCH_API_KEY` env var

### Query Strategy

- Generates queries from user's `jobTitles[]` (deduplicates, removes seniority prefixes, caps at 10 unique)
- Searches each title x location combination
- Includes empty location query for remote/national coverage
- `date_posted` parameter based on `lastSearchedAt`: month (first search), week (recent), 3days (very recent)
- `num_pages`: 5
- Rate limit: 1s between requests; `fetchWithBackoff()` retries 429/5xx up to 3 times (honors `Retry-After`, else 2s/4s/8s); after 3 consecutive rate-limited queries the run stops early
- 30s timeout per request

### Publisher Filtering

Two layers:
1. **Server-side**: `exclude_job_publishers` API parameter removes low-quality aggregators
2. **Client-side**: `TRUSTED_PUBLISHERS` whitelist (Indeed, Glassdoor, ZipRecruiter, LinkedIn, Monster, etc.)

**Excluded publishers** (14): Trabajo.org, Jobilize, Lensa, Talentify, Learn4Good, BeBee, Adzuna, Snagajob, Jooble, CareerBuilder, Dice, SimplyHired, Talent.com, PostJobFree

### Description Handling

3-tier fallback:
1. `job_description` field (primary)
2. `job_highlights` (if description empty — formats qualifications/responsibilities/benefits)
3. `fetchPageContent()` from apply URL (Puppeteer fallback for empty descriptions). The apply URL is third-party data, so it goes through the SSRF guard (`src/lib/safe-url.ts`) like user-submitted URLs

Post-processing:
- `cleanLinkedInContent()` strips LinkedIn page chrome
- `cleanDescriptionText()` removes trailing JSON metadata
- `extractSkills()` only returns items ≤ 100 chars; skips extraction when highlights used

### Expiration Filtering

Rejects listings where:
- `job_is_expired === true`
- `job_offer_expiration_datetime_utc` is in the past
- Listing older than `MAX_AGE_DAYS` (15 days)

### Seniority Extraction

Extracted from title keywords: staff, principal, lead, senior, junior, director, vp, cto

### Apply Link Selection

`getBestApplyLink()` prefers direct links from trusted publishers over generic aggregator links.

---

## Remotive

**File**: `src/services/job-search/sources/remotive.ts`
**API**: `https://remotive.com/api/remote-jobs`
**Auth**: None (public API)

### Query Strategy

- Extracts search terms from job titles (removes stop words, caps at 5 unique terms)
- Queries Remotive API with each term + limit parameter (30s timeout)
- All results are **remote** and **full-time** by default

### Filtering

- US-applicable only (via `isUSApplicable()` location filter)
- Excluded keywords filter
- Hard filters (clearance, description length)
- Salary extraction from salary string (if present)

---

## WeWorkRemotely

**File**: `src/services/job-search/sources/weworkremotely.ts`
**API**: RSS feeds (XML)
**Auth**: None (public RSS)

### RSS Feeds

- `https://weworkremotely.com/categories/remote-programming-jobs.rss`
- `https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss`

### Query Strategy

- Parses XML with `fast-xml-parser` (30s fetch timeout)
- Matches listings against user's job titles OR keywords. A title matches when **all** of its meaningful words appear in the listing title (seniority words like senior/lead/staff/jr are ignored), e.g. "Senior Software Engineer" → "software" + "engineer"
- All results are **remote** and **full-time**

### Parsing

- Company extracted from title prefix (before ":" or " - ")
- US region filtering applied
- Hard filters applied

---

## Removed Sources

HN, Adzuna and Craigslist were removed; the leftover `sources/craigslist.ts` file was deleted in 2026-11.

## HTML Descriptions

`descriptionHtml` from Remotive/WWR is untrusted third-party HTML: it is passed through `sanitizeJobHtml()` (`src/lib/sanitize.ts`) before insert and again when returned by `GET /api/jobs/[id]` and `GET /api/applications/[id]`.
