# JobApply — AI Job Application Assistant

Live at `https://jobapply.tayon.ai`

## Tech Stack

Next.js 16.4 (App Router, Turbopack), TypeScript, React 19, Tailwind CSS + shadcn/ui, MariaDB via Drizzle ORM, bcrypt + JWT auth, Stripe payments, Claude API (Sonnet 5.6: documents, resume import; Haiku 5.5: job import) + OpenAI gpt-6-luna (AI Judge), all via `src/lib/ai.ts`, Puppeteer/Chromium PDF generation, zod validation, vitest, PM2 + nginx (behind Cloudflare) on CentOS 9.

## Build & Deploy

```bash
npm run typecheck                          # tsc --noEmit
npm run lint                               # ESLint 9 flat config (eslint.config.mjs)
npm test                                   # vitest unit tests (tests/)
npm run deploy                             # scripts/deploy.sh — zero-downtime deploy (see below)
nginx -t && systemctl reload nginx         # After nginx config changes
```

- `scripts/deploy.sh`: builds into `.next-staging`, smoke-tests it on `127.0.0.1:3999`, swaps it into `.next` (old build kept as `.next-previous`), `pm2 reload jobapply --update-env`, health-checks, and rolls back automatically on failure. **Never run `npm run build` in place** while PM2 is running (deletes `.next` → crash loop).
- `.env` changes: `pm2 restart jobapply --update-env` (or just redeploy).
- PM2 binds Next to `127.0.0.1:3010`. `pm2 reload` keeps saved args, so after changing `args` in `ecosystem.config.js` run `pm2 delete jobapply && pm2 start ecosystem.config.js && pm2 save`.
- Pin new dependency versions that are at least ~2 weeks old (exact versions, no "latest").

## Knowledge Base

Navigate `docs/` for detailed context before executing tasks.

| Category | Path | Covers |
|----------|------|--------|
| Authentication | `docs/authentication/` | JWT tokens, cookies, proxy, session revocation, email verification, rate limits, admin roles, impersonation, account blocking |
| Database | `docs/database/` | All 21 tables (schema, columns, indexes), connection config, baseline/drizzle-kit, MariaDB gotchas |
| Job Search | `docs/job-search/` | 3-source pipeline, 4-layer filtering (location, hard rules, scorer, AI Judge), search API |
| Documents | `docs/documents/` | Resume/cover letter generation (Claude API), PDF export (Puppeteer), versioning |
| Applications | `docs/applications/` | 12-status tracking pipeline, timeline events, auto-creation |
| Credits | `docs/credits/` | Credit costs, tiered search pricing, Stripe checkout/webhook, 4 purchase plans |
| Profile | `docs/profile/` | User profile, skills, experience, education, resume PDF import, search configs |
| Referrals | `docs/referrals/` | Referral codes, credit bonuses (50cr), 48h cooldown after 250cr threshold |
| Fraud Prevention | `docs/fraud-prevention/` | 7 layers: disposable emails, Gmail normalization, signals, similarity, scoring, blocking |
| Admin | `docs/admin/` | Admin UI (separate sidebar/dashboard), user management, plan/rate CRUD, impersonation |
| Frontend | `docs/frontend/` | 25 pages, React components, onboarding wizard, tutorial modal, guided tour |
| Infrastructure | `docs/infrastructure/` | CentOS 9 deployment, deploy script, nginx/Cloudflare config, env vars, external services (Rexset, Stripe, APIs) |

### Retrieval Protocol

1. Read this file to identify which categories are relevant to the task
2. Read `INDEX.md` of each relevant category
3. Read the specific documents identified by the INDEX
4. Execute the task
5. Update docs if anything changed (new API, schema change, new feature, etc.)

## Project Notes

- [Architectural decisions](docs/project_notes/decisions.md) — Key design choices and rationale

## Critical Gotchas

- **MariaDB JSON**: Drizzle returns JSON columns as strings. Use `parseJson()` from `src/lib/json-parse.ts`
- **MariaDB booleans**: Returned as `0`/`1` numbers. Use truthy checks (`if (val)`) not `=== true`
- **No Set spread**: Use `Array.from(set)` instead of `[...set]` (no `--downlevelIteration`)
- **affectedRows**: counts *changed* rows, not matched ones (`-FOUND_ROWS` in `src/lib/db.ts`); search billing relies on it
- **JSearch quota**: 200 requests/month for the whole site, max 4 per search; don't test against it casually
- **Data truncation**: description/descriptionHtml truncated to 60K chars before DB insert
- **Large text columns**: `job_listings.description`/`description_html` and `generated_documents.content_html`/`content_text` are MEDIUMTEXT (TEXT is 65,535 *bytes*)
- **Async auth**: `const auth = await requireAuth(req)` (checks `users.token_version` for revoked sessions); cookie helpers in `src/lib/auth.ts` (`setAuthCookie`, `getCurrentUser`, ...) are async
- **Next 16 params**: route/page `params` are Promises — `const params = await props.params`
- **Validation**: parse bodies with `parseBody(req, schema)` / `parseId()` from `src/lib/validate.ts`; use `zBool` for booleans (UI often echoes DB rows back with `0`/`1`)
- **SSRF**: never fetch a user- or third-party-supplied URL directly — use `fetchPageContent()` / `safeFetch()` / `assertPublicHttpUrl()` (`src/lib/safe-url.ts`)
- **HTML**: sanitize untrusted HTML with `src/lib/sanitize.ts` (`sanitizeJobHtml`, `sanitizeDocumentBody`); documents are rebuilt with `buildSafeDocumentHtml()` (`src/lib/document-html.ts`)
- **PDFs**: private in `storage/resumes/` (gitignored), served only via `GET /api/documents/[id]/pdf`; never put user files in `public/`
- **Client IP**: site is behind Cloudflare (nginx snippet `/etc/nginx/snippets/cloudflare-realip.conf`); use `X-Real-IP` / `getClientIp()`, never the first `X-Forwarded-For` entry
- **Single process**: search registry and rate limiter are in-memory — they assume one PM2 fork process
- **Chromium path**: `/usr/bin/chromium-browser`; launch via `withBrowser()` (`src/lib/browser.ts`, max 2 concurrent)
- **Shell**: `rm` is aliased to interactive on this server — use `\rm -f` in scripts
- **Env vars**: After changing `.env`, restart PM2 with `--update-env` flag

## Config Files

- **Nginx**: `/etc/nginx/conf.d/jobapply.tayon.ai.conf` + `/etc/nginx/snippets/cloudflare-realip.conf`
- **Env**: `/var/www/jobapply/.env` (mode 660, no "other" access)
- **PM2**: `ecosystem.config.js` — process name `jobapply`, fork mode, `127.0.0.1:3010`; `pm2-logrotate` (server-wide)
- **Next**: `next.config.mjs` (`distDir` from `NEXT_DIST_DIR`, `serverExternalPackages`); route protection in `src/proxy.ts` (formerly `middleware.ts`)
- **Lint/Test**: `eslint.config.mjs`, `vitest.config.mts`
- **DB schema**: `src/lib/schema.ts`, `drizzle.config.ts`, baseline `drizzle/0000_baseline_2026-11-16.sql`
