# Job Search Pipeline Overview

How the job search system discovers, filters, and scores jobs. Reference when modifying the search pipeline, adding sources, or tuning filters.

---

## Architecture

Searches are **on-demand only** (no cron/scheduler). Users click "Run Search" on a search config.

**Orchestrator**: `src/services/job-search/index.ts`

### Execution Flow

1. **Pre-check**: Verify user has 5 credits (max possible cost)
2. **Atomic claim**: `UPDATE search_configs SET search_status='running' WHERE ... AND status <> 'running'` (only one request wins) + `claimSearchSlot()` in the in-process registry; others get 409
3. **Background launch**: `runSearchBackground()` — returns immediately, processes async. Searches for the **same user are serialized** (per-user promise queue), because the scorer and AI Judge operate on all of that user's jobs
4. **Source queries**: Run all enabled sources in parallel (each isolated by try/catch; `Promise.allSettled`)
5. **Filter pipeline** (4 layers applied during insertion):
   - Layer 0: Location/work type filter (`matchesSearchPreferences()`)
   - Layer 1: Hard filters (clearance keywords, description length)
   - Layer 2: Keyword scorer (0-100, auto-hides < 20)
   - Layer 3: AI Judge (OpenAI gpt-6-luna evaluation)
6. **Credit charge**: Tiered cost based on new jobs found (0-5 credits); result checked, partial charge if the balance dropped meanwhile
7. **Status update**: Write result to `searchStatus`/`searchResult` on search config (before the email; a `finally` block always releases `running`)
8. **Email notification**: Send results summary to user

### Key Constants

| Constant | Value | Location |
|----------|-------|----------|
| `MAX_RESULTS_PER_SOURCE` | 100 | `src/services/job-search/index.ts` |
| `MAX_AGE_DAYS` | 15 (all sources) | `src/services/job-search/index.ts` |
| Per-source fetch timeout | 30s | each source file |
| JSearch pacing | 1s between requests, 429/5xx backoff | `sources/jsearch.ts` |

---

## Search Config Scoping

Each search config defines its own:
- Job titles, locations, work types
- Enabled sources
- `excludeClearanceJobs` flag
- Custom `aiInstructions` for the AI Judge

The AI Judge **groups jobs by searchConfigId** and applies per-config profile + instructions, preventing cross-contamination between configs.

---

## Status Tracking

Search status stored on `search_configs.searchStatus`:
- `running` — Search in progress (sources tracked individually)
- `completed` — Finished successfully
- `failed` — Error occurred
- `null` — Never run / idle

The `/api/jobs/search/status` endpoint supports polling with per-source progress.

**Interrupted runs**: the app is a single PM2 process, so `isSearchActive(configId)` (in-process registry in `src/services/job-search/index.ts`) is the source of truth. A config whose DB status is `running` but isn't active in the process was interrupted by a restart/deploy and is marked `failed` ("Search was interrupted. Please run it again.") on the next status poll, and may be re-claimed by `POST /api/jobs/search`. Live (or queued) searches are never marked stale, however long they take. This replaced the old 30-minute stale timeout.

---

## Deduplication

Jobs are deduplicated via unique constraint `(userId, source, sourceId)`. Re-discovered jobs update existing records via `onDuplicateKeyUpdate` (updates title, company, location, salary, etc. but preserves user-set fields like `isHidden`).

---

## Email Notification

After search completes, an email is sent via Rexset API with:
- Number of new jobs found
- Credits charged
- Link to view results at `/dashboard/jobs`
