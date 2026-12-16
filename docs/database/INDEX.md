# Database

MariaDB database accessed via Drizzle ORM over Unix socket. 20 tables covering users, jobs, applications, credits, and fraud detection.

## Documents

| Document | Description |
|----------|-------------|
| [SCHEMA.md](SCHEMA.md) | All 20 tables: column definitions, types, constraints, indexes, enums, foreign keys |
| [SETUP.md](SETUP.md) | Connection config (Unix socket), Drizzle ORM setup, MariaDB-specific gotchas (JSON columns, booleans, text limits) |

## Quick Reference

- **Connection**: Unix socket `/var/lib/mysql/mysql.sock` (NOT TCP)
- **ORM**: Drizzle ORM (`src/lib/schema.ts` defines all tables)
- **Pool**: mysql2/promise, 10 connections max, queue limit 200, 10s connect timeout
- **Baseline schema**: `drizzle/0000_baseline_2026-11-16.sql` (schema-only dump of production); `drizzle.config.ts` for drizzle-kit
- **Large text**: `description`, `description_html`, `content_html`, `content_text` are MEDIUMTEXT
- **JSON columns**: Always use `parseJson()` from `src/lib/json-parse.ts`
- **Booleans**: Returned as `0`/`1` numbers, use truthy checks not `=== true`
