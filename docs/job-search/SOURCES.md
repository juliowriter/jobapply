# Job Search Sources

Integration details for each job source. Reference when debugging source-specific issues, modifying API calls, or adding new sources.

---

## JSearch (RapidAPI)

**File**: `src/services/job-search/sources/jsearch.ts`
**API**: RapidAPI JSearch endpoint
**API Key**: `JSEARCH_API_KEY` env var

### Query Strategy

The free plan allows **200 requests a month for the whole site**, and every page is one request.

- At most `MAX_REQUESTS_PER_SEARCH` (4) requests per search, one page each. `planQueries()` picks title x place pairs and rotates through the user's titles day by day
- One title per request. Joining titles with `OR` was tested in 2026-12: many combinations return nothing
- Remote queries need the word "remote" in the text; `remote_jobs_only` alone is ignored by the API
- `date_posted` is always `week`, so repeated searches share the cache
- Responses are cached for 24h in `source_cache`, shared by all users (`src/lib/source-cache.ts`)
- **Quota guard** (`src/services/job-search/quota.ts`): the `x-ratelimit-requests-*` headers are stored after each call. When spending runs more than 40 requests ahead of an even monthly pace, JSearch pauses (`SourcePausedError`), the other sources still run, and the user sees a notice
- 30s timeout, one retry on 429/5xx. If every request fails the source is recorded as `failed`

### Publisher Filtering

`onlyOnExcludedSites()` drops jobs listed only on low-quality or misleading sites: by name (`EXCLUDED_PUBLISHERS`, includes HireLane) or by link address (`EXCLUDED_HOSTS`: free web hosting used by HireLane, Hiredock, Hireza and Flexionis, which advertise jobs that lead elsewhere or that nobody else lists). A job that another site also lists is kept, and `getBestApplyLink()` then uses the other site's link. This is done on our side because the API's `exclude_job_publishers` removes results after the request is counted.

### Parsing

- Work type: the API only says remote or not; `detectWorkType()` finds hybrid roles in the text
- Employment type: both `["FULLTIME"]` and `"Full-time"` are accepted
- Seniority: whole words only ("contractor" is not "cto")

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

## Himalayas

**File**: `src/services/job-search/sources/himalayas.ts`
**API**: `https://himalayas.app/jobs/api/search` (no key; `q`, `country=US`, `sort=recent`, 20 per page)

- Runs only when the user accepts remote work. Up to 6 titles per search, rotated daily; responses cached for 6h
- Replaced Remotive (2026-12) and inherits its on/off setting in existing search configs

**Terms (himalayas.app/terms, section 113) that the code must keep to:**
- `applicationLink` is used unchanged
- a visible "via Himalayas" link (`src/components/source-credit.tsx`)
- expired jobs are removed: `removeExpiredJobs()` at each search, and the job list hides expired listings. Jobs with an application stay as the user's record
- jobs are not passed on to third parties (no feeds, no JobPosting structured data)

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

Remotive was removed in 2026-12 (13 jobs in total, and its terms forbid showing jobs to collect signups); stored Remotive jobs keep a "via Remotive" link. HN, Adzuna and Craigslist were removed earlier; the leftover `sources/craigslist.ts` file was deleted in 2026-11.

## HTML Descriptions

`descriptionHtml` from Himalayas/WWR is untrusted third-party HTML: it is passed through `sanitizeJobHtml()` (`src/lib/sanitize.ts`) before insert and again when returned by `GET /api/jobs/[id]` and `GET /api/applications/[id]`.
