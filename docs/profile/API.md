# Profile API

All profile-related endpoints including skills, experience, education, and resume import.

---

## Profile

### GET `/api/profile`
**Auth**: requireAuth

Returns: `id, name, profileEmail, phone, location, linkedinUrl, githubUrl, portfolioUrl, professionalSummary, currentTitle, yearsExperience, willingToRelocate, preferredWorkType`

### PUT `/api/profile`
**Auth**: requireAuth

All fields optional. Runs profile similarity check in background after save.

### PUT `/api/profile/onboarding`
**Auth**: requireAuth

| Parameter | Type | Description |
|-----------|------|-------------|
| `onboardingCompleted` | boolean | Mark onboarding done |
| `tourCompleted` | boolean | Mark guided tour done |

### POST `/api/profile/import-resume`
**Auth**: requireAuth
**Credits**: `resume_import` cost (one free import during onboarding with `?onboarding=1`, claimed atomically via `users.free_resume_import_used_at`; released again if the import fails)

`multipart/form-data` with `file` (PDF, max 5MB).

**Response**: `{ success: true, summary }` — summary of what was extracted.

---

## Experience

### GET `/api/experience`
**Auth**: requireAuth. Returns array ordered by `sortOrder`.

### POST `/api/experience`
**Auth**: requireAuth

| Parameter | Type | Required |
|-----------|------|----------|
| `company` | string | Yes |
| `title` | string | Yes |
| `startDate` | string | Yes |
| `endDate` | string | No |
| `isCurrent` | boolean | No |
| `location` | string | No |
| `description` | string | No |
| `achievements` | string[] | No |
| `technologies` | string[] | No |

Runs profile similarity check in background.

### PUT `/api/experience/[id]`
**Auth**: requireAuth. Same fields as POST plus `sortOrder`.

### DELETE `/api/experience/[id]`
**Auth**: requireAuth.

---

## Education

### GET `/api/education`
**Auth**: requireAuth. Returns array ordered by `sortOrder`.

### POST `/api/education`
**Auth**: requireAuth

| Parameter | Type | Required |
|-----------|------|----------|
| `institution` | string | Yes |
| `degree` | string | Yes |
| `fieldOfStudy` | string | No |
| `startDate` | string | No |
| `endDate` | string | No |
| `description` | string | No |

### PUT `/api/education/[id]`
**Auth**: requireAuth. Same fields plus `sortOrder`.

### DELETE `/api/education/[id]`
**Auth**: requireAuth.

---

## Skills

### GET `/api/skills`
**Auth**: requireAuth. Returns array ordered by `sortOrder`.

### POST `/api/skills`
**Auth**: requireAuth

| Parameter | Type | Default |
|-----------|------|---------|
| `name` | string (required) | |
| `category` | enum | `other` |
| `proficiency` | enum | `advanced` |
| `yearsUsed` | int | |
| `isPrimary` | boolean | |

### PUT `/api/skills/[id]`
**Auth**: requireAuth. Same fields plus `sortOrder`.

### DELETE `/api/skills/[id]`
**Auth**: requireAuth.

---

## Languages

Human/spoken languages with proficiency level. Surfaced as the final section on generated resumes.

### GET `/api/languages`
**Auth**: requireAuth. Returns array ordered by `sortOrder`.

### POST `/api/languages`
**Auth**: requireAuth

| Parameter | Type | Required | Default |
|-----------|------|----------|---------|
| `name` | string | Yes | |
| `proficiency` | enum | No | `fluent` |

`proficiency` must be one of `native\|fluent\|advanced\|regular\|basic`. Invalid values fall back to `fluent`. Name is trimmed and capped at 100 chars.

### PUT `/api/languages/[id]`
**Auth**: requireAuth. Same fields plus `sortOrder`. Only fields present in the body are updated.

### DELETE `/api/languages/[id]`
**Auth**: requireAuth.

---

## Search Configs

### GET `/api/search-configs`
**Auth**: requireAuth. Returns array with parsed JSON fields (jobTitles, locations, workTypes, keywords, excludedKeywords, sources).

### POST `/api/search-configs`
**Auth**: requireAuth

| Parameter | Type | Required | Default |
|-----------|------|----------|---------|
| `name` | string | Yes | |
| `jobTitles` | string[] | Yes | |
| `locations` | string[] | No | `[]` |
| `workTypes` | string[] | No | `[]` |
| `keywords` | string[] | No | `[]` |
| `excludedKeywords` | string[] | No | `[]` |
| `minSalary` | int | No | |
| `maxSalary` | int | No | |
| `salaryCurrency` | string | No | `USD` |
| `sources` | object | No | `{himalayas: true, jsearch: true, weworkremotely: true}` |
| `excludeClearanceJobs` | boolean | No | `true` |
| `aiInstructions` | string | No | |
| `requirementLevel` | string | No | `strict`, `balanced` (default) or `open` |
| `searchFrequencyHours` | int | No | `12` |

### GET/PUT/DELETE `/api/search-configs/[id]`
**Auth**: requireAuth. PUT accepts same fields as POST.

---

## `/api/certifications`

**Auth**: requireAuth

- `GET`: the user's certifications, newest first
- `POST`: `name` (required), `issuingOrg`, `issueDate`, `expiryDate`, `credentialUrl`
- `DELETE /api/certifications/[id]`

They appear in generated resumes and are filled in by the resume import. `PUT /api/profile` also accepts `writingSample` (max 5,000 chars), used for the tone of cover letters.
