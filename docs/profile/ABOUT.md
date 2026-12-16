# Profile Overview

User profile data structure and management. Reference when modifying profile features or the resume import flow.

---

## Profile Structure

### Personal Info (on `users` table)

| Field | Description |
|-------|-------------|
| `name` | Display name |
| `profileEmail` | Contact email for resumes (separate from login email) |
| `phone` | Phone number |
| `location` | User location |
| `linkedinUrl` | LinkedIn profile URL |
| `githubUrl` | GitHub profile URL |
| `portfolioUrl` | Portfolio/website URL |
| `professionalSummary` | Profile summary text |
| `currentTitle` | Current job title |
| `yearsExperience` | Years of experience (integer) |
| `willingToRelocate` | Boolean |
| `preferredWorkType` | `remote\|hybrid\|onsite\|any` |

### Skills (`skills` table)

Each skill has:
- **name**: Skill name
- **category**: `language`, `framework`, `database`, `devops`, `cloud`, `methodology`, `tool`, `soft_skill`, `other`
- **proficiency**: `beginner`, `intermediate`, `advanced`, `expert`
- **yearsUsed**: Integer
- **isPrimary**: Boolean flag for featured skills

### Work Experience (`work_experience` table)

- Company, title, location, date range
- `isCurrent`: If true, `endDate` is null
- `achievements`: JSON string array
- `technologies`: JSON string array
- Ordered by `sortOrder`

### Education (`education` table)

- Institution, degree, field of study, date range, description
- Ordered by `sortOrder`

### Languages (`languages` table)

Human/spoken languages with proficiency. Surfaced as the final section on generated resumes.

- **name**: e.g., "English", "Spanish", "Portuguese"
- **proficiency**: `native`, `fluent`, `advanced`, `regular`, `basic` (default `fluent`)
- Ordered by `sortOrder`

---

## Resume Import

**File**: `src/app/api/profile/import-resume/route.ts`
**Service**: `src/services/profile-import.ts`

### Flow

1. User uploads PDF file (max 5MB)
2. `pdf-parse` extracts text from PDF
3. Text sent to OpenAI for structured extraction (JSON schema response)
4. Extracted data validated and constrained (`validateExtracted()`)
5. Profile fields, skills, experience, and education saved to database
6. Profile similarity check run in background

### Extraction Prompt

Built by `buildExtractionPrompt()` in `src/services/profile-import.ts`. Requests JSON output with:
- `personal`: name, email, phone, location, URLs, title, yearsExperience, summary
- `skills[]`: name, category (must be valid enum), proficiency — programming languages, frameworks, tools, methodologies
- `experience[]`: company, title, location, dates (YYYY-MM-DD), isCurrent, description, achievements[], technologies[]
- `education[]`: institution, degree, fieldOfStudy, dates, description
- `languages[]`: name, proficiency (`native\|fluent\|advanced\|regular\|basic`) — human/spoken languages only; "Conversational"/"Intermediate" map to `regular`, "Elementary"/"Beginner" map to `basic`. Returns empty array if the resume mentions none.

`saveExtractedData()` returns `{ profileUpdated, skillsAdded, skillsSkipped, experienceAdded, educationAdded, languagesAdded, languagesSkipped }`. Languages are deduped case-insensitively against the user's existing `languages` rows. Work experience is deduped on company + title + start month and education on institution + degree, so re-importing a resume doesn't duplicate history; experience entries with an unparseable start date are skipped. The PDF parser is destroyed after use.

### Onboarding Mode

During onboarding (`?onboarding=1` query param), the **first** resume import is free if the user hasn't completed onboarding yet (atomic claim of `users.free_resume_import_used_at`; given back if the import fails). Onboarding can't be reset via the API, so the free import can't be repeated. Otherwise, costs credits (configurable via `resume_import` rate key). Blocked accounts get 403 either way.

---

## Profile Similarity Check

After profile save, resume import, or experience creation, `checkProfileSimilarity()` from `src/lib/profile-similarity.ts` runs in the background. See `docs/fraud-prevention/ABOUT.md` for details.
