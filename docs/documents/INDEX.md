# Documents

AI-generated resumes and cover letters using Claude API, with PDF generation via Puppeteer/Chromium.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Generation flow: structured AI output, server rendering, truth check, job keywords, PDF via Puppeteer, versioning |
| [API.md](API.md) | Document endpoints: CRUD, generate (resume/cover letter), PDF export, content editing |

## Quick Reference

- **AI model**: `claude-sonnet-5-6` (`MODELS.documents` in `src/lib/ai.ts`), JSON output, server-side refusal fallback
- **PDF engine**: Puppeteer Core + Chromium (`/usr/bin/chromium-browser`), JS disabled, network blocked, max 2 concurrent browsers (`src/lib/browser.ts`)
- **PDF output**: `storage/resumes/{docType}-{id}-{timestamp}.pdf` (private, gitignored), downloaded via authenticated `GET /api/documents/[id]/pdf`
- **HTML safety**: `src/lib/document-html.ts` + `src/lib/sanitize.ts` — body sanitized, `<head>`/CSS always generated server-side
- **Credit cost**: 5 per resume, 3 per cover letter, 2 per AI improvement (configurable via `credit_rates`)
