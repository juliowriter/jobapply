# Architectural Decisions

Log of key design decisions and their rationale. Add new entries at the top.

---

## 2026-11 — Claude Sonnet 5.5 for Documents

`claude-sonnet-4-20250514` was retired on 2026-06-15, silently breaking resume/cover-letter generation. Replaced with `claude-sonnet-5-5` (successor of the Sonnet line, cheaper than Opus) with server-side refusal fallback enabled. Rationale: same tier/cost profile the product was designed around; quality is sufficient for resumes and cover letters.

## 2026-11 — Email Verification Re-enabled

Reverses the 2026-04 decision. With verification off, every account was "verified", which (combined with an auto-login branch in `verify-email`) allowed logging in as any user with only their email, and allowed unlimited fake signups to farm referral credits. Codes are now cryptographically random, limited to 5 attempts, and credits are granted only on first verification.

## 2026-11 — Private PDF Storage

Generated PDFs moved from `public/resumes/` (served by nginx without auth, and committed to git) to `storage/resumes/` (gitignored), served only through an ownership-checked API route. The PDFs were also purged from git history. PDFs are not backed up because they can be re-rendered from `content_html`.

## 2026-11 — In-Process Search Registry Instead of Timeouts

The app runs as a single PM2 fork process, so an in-memory registry (`isSearchActive` / `claimSearchSlot`) reliably tells whether a search is alive. This replaced the 30-minute "stale" timeout, which could kill long-running live searches and left crashed searches locked for 30 minutes. **If the app is ever scaled to multiple processes, this must move to the DB (e.g. heartbeat column).** Same assumption applies to the in-memory rate limiter.

## 2026-11 — Minimal CSP

The CSP only sets `object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'` and no `script-src`. Rationale: Next.js inline scripts plus the Google Ads and Meta Pixel tags would need nonces/allow-lists; a strict script policy risked breaking conversion tracking. XSS is handled by sanitizing all untrusted HTML server-side (`src/lib/sanitize.ts`).

## 2026-11 — Pin Dependency Versions At Least 2 Weeks Old

Upgrades pin exact versions released ≥ ~2 weeks earlier (e.g. Next 16.4.5, `@anthropic-ai/sdk` 1.5.0, `pm2-logrotate` 3.0.0, puppeteer-core 25.16.0) instead of "latest", to reduce supply-chain risk from freshly published releases. Exceptions are security fixes with no older patched version (fast-xml-parser 5.12.0).

## 2026-11 — Blocked Users Can Still Log In

Blocking stops all credit-consuming actions (403) but does not prevent login, so the user sees the block banner and support contact instead of a confusing login failure.

---

## 2026-04 — Email Verification Disabled (superseded 2026-11)

Email verification temporarily disabled. Users are auto-verified at signup with credits granted immediately. Verification code (6-digit, Rexset API) is commented out but preserved in `src/app/api/auth/signup/route.ts` for re-enabling later.

## 2026-03 — Fraud Prevention: Flag, Don't Block

All fraud detection layers (except disposable email blocking) are non-blocking. They create flags for admin review rather than auto-blocking users. Rationale: avoid false positives that lock out legitimate users. Admin has final say.

## 2026-03 — On-Demand Searches Only

Job searches are triggered manually via "Run Search" button. No cron scheduler. The unused scheduler directory, `runAllActiveSearches()` and the `node-cron` dependency were removed in 2026-11. Rationale: credits are consumed per search, so automated searches could drain user credits unexpectedly.

## 2026-03 — AI Judge Fail-Safe: Hide by Default

Jobs without an AI verdict are hidden by default. Rationale: it's better for users to miss a good job than to be overwhelmed by irrelevant ones. The AI Judge has a bias toward approval to counterbalance this.

## 2026-03 — Profile-Driven Filtering

All filter layers (scorer, AI judge, hard filters) derive criteria from the user's profile and search config — nothing is hardcoded to a specific role or seniority level. This makes the system work for any user regardless of their background.

## 2026-02 — Unix Socket for MariaDB

Database connects via Unix socket (`/var/lib/mysql/mysql.sock`) instead of TCP. Root user has no TCP password, so TCP connections would fail. This is a server-specific constraint, not a design choice.

## 2026-02 — Inline Stripe price_data

Stripe checkout uses inline `price_data` instead of pre-created Stripe Products/Prices. Rationale: plans are managed in our database, not in Stripe. This avoids syncing two systems.

## 2026-02 — Edge Middleware with jose

Edge middleware uses `jose` library for JWT verification instead of `jsonwebtoken` because bcrypt and jsonwebtoken can't run in Next.js Edge Runtime. API routes (Node.js runtime) use `jsonwebtoken` + `bcrypt` directly.

*Update 2026-11*: with Next 16 the file is `src/proxy.ts` (formerly `src/middleware.ts`); it still uses `jose` and only checks the signature. Session revocation (`token_version`) is enforced by `requireAuth()` in API routes.

## 2026-01 — Em-Dash Replacement in AI Output

AI-generated documents replace em-dashes (`—`) with commas to reduce AI-writing detection signals. Applied in document generation post-processing.

## 2026-01 — Three Job Sources

After evaluating 6+ sources, settled on JSearch (RapidAPI), Remotive, and WeWorkRemotely. Removed: HN (old posts), Adzuna (aggregator, no publisher filtering), Craigslist (unreliable, low quality).
