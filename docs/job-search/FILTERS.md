# Job Search Filters

The 4-layer filtering pipeline that evaluates discovered jobs. All layers are profile-driven. Reference when tuning match quality or understanding why jobs are shown/hidden.

---

## Layer 0: Location & Work Type Filter

**File**: `src/services/job-search/location-filter.ts`

Applied during job insertion. Checks if the job matches the user's location and work type preferences from their search config.

### `matchesSearchPreferences(jobLocation, jobWorkType, jobDescription, userLocations, userWorkTypes)`

- **Work type check**: Job's workType must be in user's allowed list. "unknown" workType passes if job description hints "remote".
- **Location check**: Remote jobs always pass if user wants remote. No job location → passes. Matches user city/state against job location string. User only wants remote + job not remote → rejected.
- **State abbreviations**: Full 50-state + DC mapping for matching "FL" to "Florida", etc.

### `isUSApplicable(location)`

Used by Himalayas and WWR to filter non-US jobs. Checks 8 US patterns (United States, USA, US, Anywhere, Worldwide, North America, Americas, Global) vs 18 non-US patterns (UK, Europe, EMEA, APAC, etc.). Unknown locations default to **included** (benefit of the doubt).

---

## Layer 1: Hard Filters

**File**: `src/services/job-search/hard-filters.ts`

Binary accept/reject rules applied before database insertion.

### `shouldRejectJob(title, description, jobTitles, excludeClearanceJobs)`

| Rule | Condition | Result |
|------|-----------|--------|
| Short description | `description.length < 50` | Reject |
| Clearance required | `excludeClearanceJobs` enabled AND description contains clearance keywords | Reject |

### Clearance Keywords (27)

`security clearance`, `clearance required`, `clearance is required`, `active clearance`, `ts/sci`, `top secret`, `secret clearance`, `polygraph`, `public trust`, `citizenship required`, `must be a u.s. citizen`, `us citizen`, `u.s. citizen`, `united states citizen`, `us citizenship`, `u.s. citizenship`, `citizenship is required`, `green card`, `permanent resident`, `work authorization`, `authorized to work`, `dod`, `department of defense`, `government clearance`, `federal clearance`, `nato`, `itar`

**Note**: This filter is configurable per search config via `excludeClearanceJobs` flag.

---

## Layer 2: Keyword Scorer

**File**: `src/services/job-search/scorer.ts`

Assigns a 0-100 match score based on the user's profile. Jobs scoring < 20 are auto-hidden with `[Auto-hidden]` prefix in `matchReasoning`.

### `scoreJob(profile, job)` — Weight Breakdown

| Category | Weight | How it works |
|----------|--------|-------------|
| Skills match | 40% | Overlap between user's skills and job's `requiredSkills` / extracted keywords |
| Seniority | 25% | User's `yearsExperience` mapped to level: junior (0-2), mid (3-6), senior (7-12), staff (13+). Compared to job's detected seniority |
| Work type | 15% | Direct match preferred. "unknown" gets partial credit |
| Keywords | 10% | User's skill names found in job description text |
| Recency | 10% | All fresh jobs (within MAX_AGE_DAYS) get full points |

### Batch Processing

`scoreUnscored(userId)` processes up to 500 unscored jobs per call. The user profile is loaded fresh on every run (no cache), so profile/skill edits apply on the next search. `requiredSkills` is read with `parseJson()` so one malformed row can't abort the batch.

---

## Layer 3: AI Judge

**File**: `src/services/job-search/ai-judge.ts`

Uses `MODELS.judge` (gpt-6-luna, JSON schema output) to evaluate jobs that passed scoring. Never touches manual jobs or jobs with an application.

### `evaluateWithAI(userId)`

1. Fetches up to 200 non-hidden jobs without AI evaluation, **filtered in SQL before the LIMIT** (`match_score IS NOT NULL`, `match_reasoning` not starting with `[AI] `, `[AI-rejected]`, `[Auto-hidden`), newest first. (Previously it took 200 arbitrary rows and filtered in code, so users with 200+ judged jobs stopped getting new jobs evaluated.)
2. Groups jobs by `searchConfigId` (each config gets its own scoped profile)
3. Builds dynamic prompt per config including:
   - The full profile without name and contact details (`src/services/candidate-profile.ts`), and the config's job titles
   - Config-specific `aiInstructions`
   - User's dismissal history (50 most recent, as "job title: reason")
4. Processes batches of 5 jobs, 3 at a time, with up to 12,000 characters per job (start and end of long postings)
5. Model output is untrusted: `normalizeVerdict()` coerces `id` to a number, treats only `relevant === true` / `"true"` as relevant, drops malformed requirements, clamps `score` to 0-100 (default 50/0), caps `reason`
6. Updates are scoped to the batch job's id **and** the user (`WHERE id = ? AND user_id = ?`)
7. Returns the job IDs that were approved, rejected and left pending

### Must-have requirements

For each job the AI lists up to 8 must-haves the posting states, each with `core`, `evidence` (words from the profile) and `status` (`met`, `close`, `missing`). A claim without evidence is stored as `missing`. Preferred items and everyday basics (Git, Agile, soft skills) are left out. The AI also answers `relevant`: right field, right seniority, a real posting.

**The code decides**, in `decideMatch()` (`job-rules.ts`), using the search's `requirement_level`:

| Level | Hidden when |
|---|---|
| `strict` | any must-have is missing |
| `balanced` (default) | one core or two ordinary must-haves are missing |
| `open` | never because of requirements |

`relevant: false` hides the job at every level. `close` never counts as missing. Scores are capped when something is missing: 70 for one ordinary gap, 50 for two or more, 40 for a core one.

The profile is the only source of truth: a skill the user has but didn't list counts as missing. The Missing Skills panel on the jobs page shows which ones come up most (`countMissingSkills()`), adds them on click, and re-checks jobs.

### Re-check

`recheckJobs(userId)` (`index.ts`) judges jobs from the last 30 days again with the current profile. It is free, runs in the per-user queue, and skips manual, dismissed, applied-to and user-hidden or user-restored jobs. If the AI fails, a job keeps its old verdict.

### Fail-Safe

A failed or partial batch is retried once. Jobs still without a verdict are **hidden** with `[AI-pending]`, not charged, and judged again on the next search. This prevents unvetted jobs from appearing in the user's feed.

### Auto-Learn

Users can dismiss jobs with a reason (stored in `dismissReason` column on `job_listings`). The 50 most recent dismissal reasons are aggregated and injected into the AI Judge prompt, teaching it the user's preferences over time.

---

## Pre-Insert Rules

- `locationMatches()` (`location-filter.ts`): same state, or same city when a state is missing. Whole words only, so "CA" doesn't match "Chicago"
- `isBelowMinSalary()` (`job-rules.ts`): rejects only when the stated pay (yearly equivalent) is below the config's minimum. Jobs without pay are kept
