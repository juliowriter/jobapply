# Database Setup

Connection configuration, ORM setup, and MariaDB-specific gotchas. Reference when setting up the database, debugging connection issues, or working with Drizzle ORM.

---

## Connection

```
Socket: /var/lib/mysql/mysql.sock
Driver: mysql2/promise
Pool:   10 connections max, waitForConnections, queueLimit 200,
        connectTimeout 10s, TCP keep-alive
```

Configured in `src/lib/db.ts` via environment variables:

| Env Var | Default | Description |
|---------|---------|-------------|
| `DB_SOCKET` | `/var/lib/mysql/mysql.sock` | Unix socket path |
| `DB_USER` | — | Database user (dedicated user with privileges on the app database only) |
| `DB_PASSWORD` | — | Database password |
| `DB_NAME` | `jobapply` | Database name |

**Important**: The app connects via Unix socket as the dedicated `jobapply` user (created 2026-11-17, replacing root). The MariaDB admin account is not used by the app.

---

## ORM: Drizzle

- **Schema file**: `src/lib/schema.ts` — all table definitions
- **Exports**: `db` (Drizzle instance), `pool` (raw mysql2 pool for transactions)
- **Baseline**: `drizzle/0000_baseline_2026-11-16.sql` — schema-only `mariadb-dump` of production (20 tables). Versioned in git (`!drizzle/*.sql` in `.gitignore`).
- **drizzle-kit**: `drizzle.config.ts` points at `src/lib/schema.ts` and `./drizzle`. drizzle-kit connects over **TCP** using `DB_HOST`/`DB_PORT`/`DB_USER`/`DB_PASSWORD` from `.env` (the `jobapply` user works over TCP). Run it with the env loaded: `set -a; . ./.env; set +a; npx drizzle-kit generate`. Keep `schema.ts` and the migrations in sync.
- `schema.ts` declares the live unique keys (`uk_users_email`, `referral_code`, `idx_tx_stripe`).

---

## MariaDB Gotchas

### JSON Columns

MariaDB stores JSON as `longtext`. Drizzle returns JSON columns as **strings**, not parsed objects.

**Always** use `parseJson()` from `src/lib/json-parse.ts` when reading JSON fields:

```typescript
import { parseJson } from "@/lib/json-parse";

// Wrong — will be a string
const skills = row.requiredSkills;

// Correct
const skills = parseJson(row.requiredSkills, []);
```

### Booleans

Drizzle returns MariaDB booleans as `0` or `1` (numbers), not `true`/`false`.

```typescript
// Wrong — 0 !== false evaluates to true
if (user.isAdmin !== false) { ... }

// Correct — truthy check
if (user.isAdmin) { ... }
```

### Text Column Limits

`TEXT` holds 65,535 **bytes** (a 60K-character string with multibyte text can exceed it). The large content columns are therefore `MEDIUMTEXT` (16 MB): `job_listings.description`, `job_listings.description_html`, `generated_documents.content_html`, `generated_documents.content_text`.

Strict SQL mode is on, so over-long varchar values fail the insert. Truncation/clamping before insert:

| Field | Max | Where |
|-------|-----|-------|
| `description` / `descriptionHtml` | 60,000 chars | `src/services/job-search/index.ts` (`insertJobs`) |
| `title` / `company` / `location` | 500 / 300 / 300 | `insertJobs` and `src/app/api/jobs/route.ts` (URL/file import) |
| `sourceId` / `sourceUrl` / `companyLogoUrl` | 500 / 2000 / 1000 | `insertJobs` |
| AI-extracted enums (`workType`, `employmentType`, `salaryPeriod`) | allow-listed | `src/app/api/jobs/route.ts` (`pickEnum`) |

### No Set Spread

TypeScript config doesn't support `--downlevelIteration`. Use `Array.from()`:

```typescript
// Wrong — runtime error
const arr = [...mySet];

// Correct
const arr = Array.from(mySet);

// Also for Map
const keys = Array.from(myMap.keys());
const entries = Array.from(myMap.entries());
```
