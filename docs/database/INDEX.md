# Database

MariaDB database accessed via Drizzle ORM over Unix socket. 21 tables covering users, jobs, applications, credits, and fraud detection.

## Documents

| Document | Description |
|----------|-------------|
| [SCHEMA.md](SCHEMA.md) | All 21 tables: column definitions, types, constraints, indexes, enums, foreign keys |
| [SETUP.md](SETUP.md) | Connection config (Unix socket), Drizzle ORM setup, MariaDB-specific gotchas (JSON columns, booleans, text limits) |

## Quick Reference

- **Connection**: Unix socket `/var/lib/mysql/mysql.sock` (NOT TCP)
- **ORM**: Drizzle ORM (`src/lib/schema.ts` defines all tables)
- **Pool**: mysql2/promise, 10 connections max, queue limit 200, 10s connect timeout
- **Baseline schema**: `drizzle/0000_baseline_2026-11-16.sql` (schema-only dump of production); `drizzle.config.ts` for drizzle-kit. Later changes: `drizzle/0001_review_2026-12.sql`, `drizzle/0002_requirement_match.sql`
- **affectedRows**: counts *changed* rows (`-FOUND_ROWS` in `src/lib/db.ts`), so an update that changes nothing returns 0
- **Large text**: `description`, `description_html`, `content_html`, `content_text` are MEDIUMTEXT
- **JSON columns**: Always use `parseJson()` from `src/lib/json-parse.ts`
- **Booleans**: Returned as `0`/`1` numbers, use truthy checks not `=== true`
