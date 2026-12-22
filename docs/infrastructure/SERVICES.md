# External Services

All third-party service integrations. Reference when debugging API issues, updating credentials, or understanding dependencies.

---

## Claude API (Anthropic)

**Purpose**: Resume and cover letter generation
**SDK**: `@anthropic-ai/sdk` 1.5.0 (pinned)
**Models**: `claude-sonnet-5-6` (documents, resume import) and `claude-haiku-5-5` (job import), set in `src/lib/ai.ts`. Each call logs tokens and approximate cost
**Env**: `CLAUDE_API_KEY`
**Used in**: `src/app/api/documents/generate/route.ts`

Call: `client.beta.messages.create` with `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"` (server-side refusal fallback), `max_tokens: 16000`, `output_config: { effort: "medium" }`, no `thinking` param (adaptive; `disabled` returns 400 on Sonnet 5.5). Retries: SDK `maxRetries: 3` (429/5xx/529), `timeout: 180s`. See `docs/documents/ABOUT.md`.

---

## OpenAI API

**Purpose**: Job evaluation (AI Judge) + job metadata extraction (URL/file import) + resume parsing
**Integration**: Raw `fetch()` — no SDK
**Model**: gpt-6-luna (AI Judge only, temperature 0.3, JSON schema output)
**Env**: `OPENAI_API_KEY` (per-app "JobApply" project key; the shared legacy user key is being revoked)
**Timeouts**: `AbortSignal.timeout` — 90s AI Judge and resume parsing, 60s per job-import call
**Request rules (gpt-6-luna)**: always send `reasoning_effort: "none"` (otherwise temperature ≠ 1 returns 400) and use `max_completion_tokens` (`max_tokens` returns 400)

**Used in**:
- `src/services/job-search/ai-judge.ts` — Job evaluation
- `src/app/api/jobs/route.ts` — URL/file job extraction (two calls: metadata + description)
- `src/services/profile-import.ts` (via `src/app/api/profile/import-resume/route.ts`) — Resume parsing

---

## Rexset Email API

**Purpose**: Sending emails (verification codes, search notifications)
**Endpoint**: `https://send.rexset.com/send.php`
**Auth**: `X-API-Key` header
**Env**: `REXSET_API_KEY`
**Sender**: `jobapply@tayon.ai` ("JobApply")
**File**: `src/lib/email.ts`

Functions:
- `sendEmail(to, subject, body, isHtml)` — Generic email sending
- `sendVerificationEmail(to, code)` — Styled verification code email

---

## Stripe

**Purpose**: Credit purchases
**SDK**: `stripe` npm package
**Env**: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

**Integration details**: See `docs/credits/PLANS.md`

---

## RapidAPI (JSearch)

**Purpose**: Job search source
**Endpoint**: `https://jsearch.p.rapidapi.com/search`
**Auth**: `X-RapidAPI-Key` header
**Env**: `JSEARCH_API_KEY`
**File**: `src/services/job-search/sources/jsearch.ts`

**Integration details**: See `docs/job-search/SOURCES.md`

---

## Puppeteer / Chromium

**Purpose**: PDF generation + web scraping fallback
**Packages**: `puppeteer-core` 25.16.0, `puppeteer-extra`, `puppeteer-extra-plugin-stealth` (all in `serverExternalPackages`)
**Chromium path**: `/usr/bin/chromium-browser`
**Launcher**: `withBrowser()` in `src/lib/browser.ts` — max 2 concurrent browsers (others queue up to 60s), browser always closed

### PDF Generation

Used in `src/app/api/documents/[id]/pdf/route.ts`. Renders sanitized HTML with JavaScript disabled and every non-`data:` request aborted, exports a Letter-size PDF into `storage/resumes/`.

### Web Scraping

Used in `src/lib/fetch-page.ts` as fallback when simple `fetch()` is blocked:

0. `assertPublicHttpUrl(url)` (`src/lib/safe-url.ts`) rejects non-http(s), odd ports, credentials, and hosts resolving to private/loopback/link-local/metadata addresses (throws `UnsafeUrlError`)
1. `fetchPageContent(url)` tries simple fetch first via `safeFetch()` (manual redirects, each hop re-validated)
2. `looksLikeChallenge(text)` checks for bot protection markers (Cloudflare, verification pages)
3. Falls back to Puppeteer with stealth plugin (randomized viewport, user agent, etc.); request interception aborts any request failing the SSRF guard (including `file://`)
4. `cleanLinkedInContent(text)` strips LinkedIn page chrome if LinkedIn URL detected
5. `stripHtml(html)` converts HTML to clean text

### Configuration

```typescript
{
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"]
}
```

---

## pdf-parse

**Purpose**: Extract text from PDF files (resume import, job file upload)
**Package**: `pdf-parse`
**Used in**: Resume import route, job file upload
**Limit**: 5MB file size
**Fix file**: `src/lib/pdf-text-fix.ts` — Additional text cleanup for PDF extraction artifacts
