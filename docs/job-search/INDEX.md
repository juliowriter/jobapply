# Job Search

On-demand job search pipeline with 3 sources, 4-layer filtering (location, hard rules, keyword scoring, AI evaluation), and per-config customization.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Pipeline overview: 4 filtering layers, on-demand execution, background processing, email notifications |
| [SOURCES.md](SOURCES.md) | JSearch, Himalayas, WeWorkRemotely: API integration details, publisher filtering, dedup, rate limits |
| [FILTERS.md](FILTERS.md) | Hard filters (clearance keywords), keyword scorer (weights breakdown), AI Judge (OpenAI gpt-6-luna), location filter |
| [API.md](API.md) | Jobs endpoints: CRUD, search trigger, status polling, dismiss reasons, job title suggestions |

## Quick Reference

- **Sources**: JSearch (RapidAPI, 200 requests/month site-wide), Himalayas, WeWorkRemotely
- **Max age**: 15 days (JSearch), 45 days (Himalayas, WWR)
- **Max results**: 100 per source per search
- **Credit cost**: 0-5 tiered by new AI-approved jobs
- **Orchestrator**: `src/services/job-search/index.ts` (in-process search registry: `isSearchActive`, `claimSearchSlot`; per-user serialized runs)
- **SSRF guard**: all server-side page fetches go through `src/lib/safe-url.ts`
- **HTML**: `descriptionHtml` sanitized with `sanitizeJobHtml()` (insert + output)
