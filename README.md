# JobApply

An AI-powered job application assistant by [Tayon.ai](https://tayon.ai). Live at **[jobapply.tayon.ai](https://jobapply.tayon.ai)**.

> **Source-available, not open source.** This code is public for reference only. You may not run, host, copy or redistribute it without permission. See [LICENSE](LICENSE).

## What it does

- **Job search.** Pulls listings from several job sources and filters them in four layers: location and work type, hard rules, a profile-based relevance scorer, and an AI Judge that learns from the jobs you dismiss.
- **Tailored documents.** Generates a resume and cover letter for each job with Claude, and exports them to PDF.
- **Application tracking.** Moves each application through a 12-status pipeline, with a timeline of events and dashboard analytics.
- **Job import.** Adds jobs from a URL, a PDF or TXT file, or manual entry. Also imports your profile from an existing resume.
- **Credits and payments.** Uses a credit system with Stripe checkout, tiered search pricing and referral bonuses.
- **Abuse protection.** Includes email verification, rate limits, fraud scoring and an admin panel.

## Tech stack

| Area | Technology |
|------|------------|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS, shadcn/ui |
| Database | MariaDB via Drizzle ORM |
| Auth | bcrypt + JWT (httpOnly cookies, session revocation) |
| AI | Claude API (documents), OpenAI (AI Judge, import extraction) |
| PDF and scraping | Puppeteer + Chromium |
| Payments | Stripe |
| Validation and tests | zod, vitest |
| Hosting | PM2 + nginx behind Cloudflare |

## Project structure

```
src/
  app/          Pages and API routes (App Router)
  components/   React components (UI, layout, onboarding, tutorial)
  lib/          Auth, DB schema, validation, sanitization, SSRF-safe fetch, credits
  services/     Job search pipeline (sources, filters, scoring, AI Judge)
  proxy.ts      Route protection
drizzle/        Database schema baseline
docs/           Knowledge base, one folder per feature area
tests/          Unit tests
scripts/        Zero-downtime deploy script
```

Start with [`docs/`](docs/) for detailed design notes on each area. Key decisions are in [`docs/project_notes/decisions.md`](docs/project_notes/decisions.md).

## Development

These steps are for evaluation and contributors with permission. See [LICENSE](LICENSE).

Requirements: Node.js 20+, MariaDB, and Chromium (for PDF generation).

```bash
npm install
# create .env with the variables below
npm run dev
```

The database schema is in `drizzle/0000_baseline_2026-11-16.sql` and `src/lib/schema.ts`.

### Environment variables

| Variable | Purpose |
|----------|---------|
| `JWT_SECRET` | JWT signing key (required, at least 32 characters) |
| `DB_HOST`, `DB_PORT`, `DB_SOCKET`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MariaDB connection |
| `NEXT_PUBLIC_APP_URL` | Public base URL of the app |
| `CLAUDE_API_KEY` | Claude API (document generation) |
| `OPENAI_API_KEY` | OpenAI API (AI Judge, imports) |
| `JSEARCH_API_KEY` | RapidAPI JSearch job source |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe payments |
| `REXSET_API_KEY` | Transactional email |
| `PUPPETEER_EXECUTABLE_PATH` | Chromium binary path (optional) |

### Scripts

```bash
npm run dev         # development server
npm run typecheck   # TypeScript check
npm run lint        # ESLint
npm test            # vitest unit tests
npm run deploy      # production deploy (scripts/deploy.sh)
```

## Security

If you find a security issue, please email **support@tayon.ai** instead of opening a public issue.

## License

Copyright © 2026 Tayon INC. All rights reserved. Source-available under the terms in [LICENSE](LICENSE).
