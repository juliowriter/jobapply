# Documents

AI-generated resumes and cover letters using Claude API, with PDF generation via Puppeteer/Chromium.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Generation flow: Claude API prompts, ATS-friendly HTML, PDF via Puppeteer, versioning, em-dash replacement |
| [API.md](API.md) | Document endpoints: CRUD, generate (resume/cover letter), PDF export, content editing |

## Quick Reference

- **AI model**: `claude-sonnet-5-5` (Claude Sonnet 4 was retired 2026-06-15), server-side refusal fallback, SDK retries
- **PDF engine**: Puppeteer Core + Chromium (`/usr/bin/chromium-browser`), JS disabled, network blocked, max 2 concurrent browsers (`src/lib/browser.ts`)
- **PDF output**: `storage/resumes/{docType}-{id}-{timestamp}.pdf` (private, gitignored), downloaded via authenticated `GET /api/documents/[id]/pdf`
- **HTML safety**: `src/lib/document-html.ts` + `src/lib/sanitize.ts` — body sanitized, `<head>`/CSS always generated server-side
- **Credit cost**: 2 per resume, 2 per cover letter (configurable via `credit_rates`)
