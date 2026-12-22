# Database Schema

All 20 tables defined in `src/lib/schema.ts`. Reference when writing queries, creating migrations, or understanding data relationships.

---

## Users & Authentication

### `users`

Primary user accounts table. Stores credentials, profile info, credit balance, and account status.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `passwordHash` | varchar(255) | NOT NULL | bcrypt hash |
| `name` | varchar(100) | default "" | Display name |
| `email` | varchar(255) | NOT NULL | Login email (unique, lowercase) |
| `profileEmail` | varchar(255) | | Separate contact email for resumes |
| `isAdmin` | boolean | default false | Admin role flag |
| `credits` | int | default 0 | Current credit balance |
| `phone` | varchar(30) | | Contact phone |
| `location` | varchar(200) | | User location |
| `linkedinUrl` | varchar(500) | | |
| `githubUrl` | varchar(500) | | |
| `portfolioUrl` | varchar(500) | | |
| `professionalSummary` | text | | Profile summary |
| `writingSample` | text | | Optional text by the user; sets the tone of cover letters |
| `currentTitle` | varchar(200) | | Current job title |
| `yearsExperience` | int | | Years of experience |
| `willingToRelocate` | boolean | default true | |
| `preferredWorkType` | enum | default "remote" | `remote\|hybrid\|onsite\|any` |
| `onboardingCompleted` | boolean | default false | |
| `tourCompleted` | boolean | default false | |
| `referralCode` | varchar(20) | | 8 hex chars, unique |
| `referredById` | int | FK → users.id | Who referred this user |
| `agreedToTermsAt` | timestamp | | Terms acceptance timestamp |
| `emailVerified` | boolean | default false | Email verification status |
| `verificationCode` | varchar(6) | | 6-digit email code |
| `verificationCodeExpiresAt` | timestamp | | Code expiry (30 min) |
| `verificationAttempts` | int | default 0 | Wrong codes for the current code; 5 invalidates it |
| `tokenVersion` | int | default 0 | Embedded in JWT (`tv`); bump to revoke all sessions |
| `freeResumeImportUsedAt` | timestamp | | Set when the one free onboarding resume import is claimed |
| `normalizedEmail` | varchar(255) | | Gmail-normalized email for alias duplicate checks |
| `blockedAt` | timestamp | | Account blocked timestamp |
| `blockReason` | text | | Admin-provided reason |
| `createdAt` | timestamp | defaultNow | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

**Indexes**: `uk_users_email(email) UNIQUE`, `referral_code(referralCode) UNIQUE`, `idx_users_normalized_email(normalizedEmail)`

---

## Profile Data

### `skills`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `name` | varchar(100) | NOT NULL | Skill name |
| `category` | enum | default "other" | `language\|framework\|database\|devops\|cloud\|methodology\|tool\|soft_skill\|other` |
| `proficiency` | enum | default "advanced" | `beginner\|intermediate\|advanced\|expert` |
| `yearsUsed` | int | | |
| `isPrimary` | boolean | default false | |
| `sortOrder` | int | default 0 | |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_skills_user(userId)`

### `work_experience`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `company` | varchar(200) | NOT NULL | |
| `title` | varchar(200) | NOT NULL | |
| `location` | varchar(200) | | |
| `startDate` | date | NOT NULL | |
| `endDate` | date | | NULL if current |
| `isCurrent` | boolean | default false | |
| `description` | text | | |
| `achievements` | json | | String array |
| `technologies` | json | | String array |
| `sortOrder` | int | default 0 | |
| `createdAt` | timestamp | defaultNow | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

**Indexes**: `idx_experience_user(userId)`

### `education`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `institution` | varchar(200) | NOT NULL | |
| `degree` | varchar(200) | NOT NULL | |
| `fieldOfStudy` | varchar(200) | | |
| `startDate` | date | | |
| `endDate` | date | | |
| `description` | text | | |
| `sortOrder` | int | default 0 | |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_education_user(userId)`

### `languages`

Human/spoken languages with proficiency level. Surfaced as the final section of generated resumes.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `name` | varchar(100) | NOT NULL | e.g., "English" |
| `proficiency` | enum | default "fluent" | `native\|fluent\|advanced\|regular\|basic` |
| `sortOrder` | int | default 0 | |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_languages_user(userId)`

### `certifications`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `name` | varchar(200) | NOT NULL | |
| `issuingOrg` | varchar(200) | | |
| `issueDate` | date | | |
| `expiryDate` | date | | |
| `credentialUrl` | varchar(500) | | |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_certs_user(userId)`

---

## Job Search

### `search_configs`

User-defined job search parameters. Each user can have multiple configs.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `name` | varchar(100) | NOT NULL | Config display name |
| `isActive` | boolean | default true | |
| `jobTitles` | json | NOT NULL | String array of target titles |
| `locations` | json | | String array |
| `workTypes` | json | | String array |
| `keywords` | json | | String array |
| `excludedKeywords` | json | | String array |
| `minSalary` | int | | |
| `maxSalary` | int | | |
| `salaryCurrency` | varchar(3) | default "USD" | |
| `sources` | json | | `{himalayas: bool, jsearch: bool, weworkremotely: bool}` (older rows: `remotive`) |
| `excludeClearanceJobs` | boolean | default true | |
| `aiInstructions` | text | | Custom AI Judge instructions per config |
| `requirementLevel` | enum | NOT NULL, default `balanced` | `strict`, `balanced`, `open` |
| `searchFrequencyHours` | int | default 12 | |
| `lastSearchedAt` | timestamp | | |
| `searchStatus` | varchar(20) | | `running\|completed\|failed\|null` |
| `searchResult` | text | | JSON search result summary |
| `createdAt` | timestamp | defaultNow | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

**Indexes**: `idx_search_user(userId)`

### `job_listings`

Discovered jobs, scoped per user. Deduplication via unique constraint on (userId, source, sourceId).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `source` | varchar(50) | NOT NULL | `jsearch\|himalayas\|weworkremotely\|manual` (older: `remotive`, `hackernews`) |
| `sourceId` | varchar(500) | NOT NULL | External job ID |
| `sourceUrl` | varchar(2000) | NOT NULL | Apply URL |
| `title` | varchar(500) | NOT NULL | |
| `company` | varchar(300) | NOT NULL | |
| `companyLogoUrl` | varchar(1000) | | |
| `location` | varchar(300) | | |
| `workType` | enum | default "unknown" | `remote\|hybrid\|onsite\|unknown` |
| `employmentType` | enum | default "unknown" | `full_time\|part_time\|contract\|freelance\|internship\|unknown` |
| `description` | mediumtext | | Plain text (truncated to 60K chars) |
| `descriptionHtml` | mediumtext | | HTML, sanitized with `sanitizeJobHtml()` before insert |
| `salaryMin` | int | | |
| `salaryMax` | int | | |
| `salaryCurrency` | varchar(3) | | |
| `salaryPeriod` | enum | | `hourly\|daily\|weekly\|monthly\|yearly` |
| `requiredSkills` | json | | String array |
| `seniorityLevel` | varchar(50) | | |
| `matchScore` | decimal(5,2) | | 0-100 from scorer/AI |
| `matchReasoning` | text | | Prefixed: `[AI]`, `[AI-rejected]`, `[Auto-hidden]` |
| `requirements` | json | | Must-haves checked by the AI Judge: `[{name, core, evidence, status}]`. Empty for jobs in another field |
| `postedAt` | timestamp | | |
| `expiresAt` | timestamp | | |
| `discoveredAt` | timestamp | defaultNow | |
| `searchConfigId` | int | FK → search_configs.id | Which config found this |
| `isHidden` | boolean | default false | |
| `dismissReason` | text | | User-provided reason for hiding |
| `rawData` | json | | Full API response |

**Indexes**: `uk_user_source_listing(userId, source, sourceId) UNIQUE`, `idx_listings_user(userId)`, `idx_listings_score(matchScore)`, `idx_listings_discovered(discoveredAt)`

### `search_runs`

Audit trail for each search execution per source.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `searchConfigId` | int | FK → search_configs.id | |
| `source` | varchar(50) | NOT NULL | |
| `status` | enum | default "running" | `running\|completed\|failed` |
| `jobsFound` | int | default 0 | Total from source |
| `jobsNew` | int | default 0 | New (not duplicate) |
| `errorMessage` | text | | |
| `durationMs` | int | | |
| `startedAt` | timestamp | defaultNow | |
| `completedAt` | timestamp | | |

**Indexes**: `idx_runs_config(searchConfigId)`

---

## Applications & Documents

### `applications`

Job application tracking with 12-status pipeline.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `jobListingId` | int | FK → job_listings.id | |
| `status` | enum | default "interested" | See statuses below |
| `appliedAt` | timestamp | | Auto-set when status → "applied" |
| `responseAt` | timestamp | | |
| `notes` | text | | |
| `offeredSalary` | int | | |
| `offeredSalaryCurrency` | varchar(3) | | |
| `createdAt` | timestamp | defaultNow | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

**Statuses**: `interested`, `resume_generated`, `applied`, `phone_screen`, `technical_interview`, `onsite_interview`, `offer_received`, `offer_accepted`, `offer_declined`, `rejected`, `withdrawn`, `ghosted`

**Indexes**: `uk_user_listing(userId, jobListingId) UNIQUE`, `idx_app_status(userId, status)`

### `application_events`

Timeline audit log for application status changes.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `applicationId` | int | FK → applications.id | |
| `eventType` | varchar(50) | NOT NULL | e.g., `status_change` |
| `oldValue` | varchar(200) | | Previous status |
| `newValue` | varchar(200) | | New status |
| `notes` | text | | |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_events_app(applicationId)`

### `generated_documents`

AI-generated resumes, cover letters, and interview prep.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `applicationId` | int | FK → applications.id | |
| `docType` | enum | NOT NULL | `resume\|cover_letter\|interview_prep` |
| `contentHtml` | mediumtext | NOT NULL | Full HTML document (sanitized body + server CSS) |
| `contentText` | mediumtext | | Sanitized body HTML from the model |
| `matchReport` | json | | `{keywords: string[]}` from the job posting |
| `pdfPath` | varchar(500) | | PDF file name in `storage/resumes/` (legacy rows: `/resumes/<file>.pdf`; both resolve by basename) |
| `promptUsed` | text | | Full AI prompt |
| `modelUsed` | varchar(100) | | e.g., `claude-sonnet-5-6` (older rows: `claude-sonnet-4-20250514`) |
| `tokensUsed` | int | | |
| `version` | int | default 1 | Incremented per regeneration |
| `isActive` | boolean | default true | Only latest version is active |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_docs_app(applicationId, docType)`

---

## Credits & Payments

### `credit_plans`

Purchasable credit packages displayed to users.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `name` | varchar(100) | NOT NULL | e.g., "Job Explorer" |
| `credits` | int | NOT NULL | Credits in package |
| `priceCents` | int | NOT NULL | Price in USD cents |
| `isActive` | boolean | default true | Shown to users |
| `sortOrder` | int | default 0 | Display order |
| `createdAt` | timestamp | defaultNow | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

### `credit_transactions`

Full ledger of all credit changes (purchases, usage, refunds, bonuses).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `amount` | int | NOT NULL | Positive=credit, negative=debit |
| `type` | enum | NOT NULL | `purchase\|usage\|refund\|admin_adjustment\|signup_bonus\|referral_bonus` |
| `description` | varchar(500) | NOT NULL | Human-readable |
| `balanceAfter` | int | NOT NULL | Balance after this transaction |
| `stripeSessionId` | varchar(255) | | For idempotent Stripe processing |
| `pendingUntil` | timestamp | | Referral bonuses pending 48h |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_tx_user(userId, createdAt)`, `idx_tx_stripe(stripeSessionId) UNIQUE` (NULLs allowed; enforces Stripe idempotency)

### `credit_rates`

Configurable cost per action (admin-editable).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `rateKey` | varchar(50) | NOT NULL, UNIQUE | e.g., `resume`, `cover_letter`, `url_import` |
| `credits` | int | NOT NULL | Cost in credits |
| `label` | varchar(100) | NOT NULL | Display label |
| `description` | varchar(255) | | |
| `sortOrder` | int | default 0 | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

**Indexes**: `idx_cr_key(rateKey) UNIQUE`

### `search_credit_tiers`

Graduated search costs based on the number of new AI-approved jobs.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `minJobs` | int | NOT NULL | Tier lower bound |
| `maxJobs` | int | | Tier upper bound (NULL = unlimited) |
| `credits` | int | NOT NULL | Cost for this tier |
| `sortOrder` | int | default 0 | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

---

## Credentials

### `source_credentials`

Encrypted API credentials per job source.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `source` | varchar(50) | NOT NULL | |
| `credentialType` | enum | NOT NULL | `api_key\|username_password\|cookie\|oauth_token` |
| `credentialsEncrypted` | text | NOT NULL | |
| `isActive` | boolean | default true | |
| `lastUsedAt` | timestamp | | |
| `createdAt` | timestamp | defaultNow | |
| `updatedAt` | timestamp | defaultNow, onUpdate | |

**Indexes**: `uk_source_cred(userId, source) UNIQUE`

---

## Fraud Detection

### `signup_signals`

Device fingerprint data captured at registration.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `ipAddress` | varchar(45) | | IPv4 or IPv6 |
| `userAgent` | text | | |
| `screenResolution` | varchar(20) | | e.g., "1920x1080" |
| `timezone` | varchar(50) | | |
| `language` | varchar(20) | | |
| `platform` | varchar(50) | | |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_ip(ipAddress)`, `idx_signal_user(userId)`

### `fraud_flags`

Suspicious activity flags for admin review.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `userId` | int | FK → users.id | |
| `flagType` | enum | NOT NULL | `profile_similarity\|referral_chain\|device_match\|email_alias` |
| `details` | text | | Human-readable explanation |
| `matchedUserId` | int | | Related user ID |
| `resolved` | boolean | default false | Admin-resolved |
| `createdAt` | timestamp | defaultNow | |

**Indexes**: `idx_flag_user(userId)`, `idx_unresolved(resolved, createdAt)`

---

## Reference Data

### `job_title_groups`

Canonical job title mapping for autocomplete suggestions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | int | PK, autoincrement | |
| `groupName` | varchar(200) | NOT NULL | Group category |
| `title` | varchar(300) | NOT NULL | Individual title variant |

**Indexes**: `idx_jtg_title(title) UNIQUE`, `idx_jtg_group(groupName)`

---

### `source_cache`

Shared cache for job source responses and API quota state. Expired rows are deleted on write.

| Column | Type | Notes |
|--------|------|-------|
| `cacheKey` | char(64) | PK, SHA-256 of the request or name |
| `payload` | mediumtext | JSON |
| `expiresAt` | timestamp | Indexed |
