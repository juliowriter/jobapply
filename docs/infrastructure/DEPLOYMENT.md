# Deployment

Server setup, build process, and configuration. Reference when deploying, updating, or debugging server issues.

---

## Server Environment

| Component | Value |
|-----------|-------|
| OS | CentOS 9 (Linux 5.14) |
| Node.js | v24 |
| Next.js | 16.4 (Turbopack build), React 19 |
| PM2 | Process manager (fork mode), `pm2-logrotate` |
| Port | 3010, bound to `127.0.0.1` only (`next start -H 127.0.0.1`) |
| Edge | Cloudflare → nginx → Next |
| Domain | `jobapply.tayon.ai` |

---

## Build & Deploy

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # ESLint 9 flat config (eslint.config.mjs)
npm test              # vitest unit tests (tests/, vitest.config.mts)
npm run deploy        # zero-downtime deploy (scripts/deploy.sh)

pm2 logs jobapply     # logs
pm2 status
```

### `scripts/deploy.sh`

1. Builds into `.next-staging` (`NEXT_DIST_DIR`, read by `next.config.mjs` `distDir`) while the live app keeps serving `.next`
2. Smoke-tests the staging build on `127.0.0.1:3999` (`/login` must return 200); on failure the live app is untouched
3. Swaps: `.next` → `.next-previous`, `.next-staging` → `.next`
4. `pm2 reload jobapply --update-env`, then health-checks `:3010`; if unhealthy, restores `.next-previous` and reloads again

Never run `npm run build` in place while PM2 is running: it deletes `.next` and caused crash loops ("Could not find a production build").

**PM2 args**: `pm2 reload` keeps the saved arguments. After changing `args` in `ecosystem.config.js`, run `pm2 delete jobapply && pm2 start ecosystem.config.js && pm2 save` (≈2s downtime). `.env` changes still need `--update-env`.

### Log rotation

`pm2-logrotate@3.0.0` (pinned) is installed **server-wide** (affects every PM2 app): `max_size 20M`, `retain 10`, `compress true`.

---

## Nginx Configuration

**File**: `/etc/nginx/conf.d/jobapply.tayon.ai.conf`

### Key Locations

| Path | Handler | Timeout/Cache |
|------|---------|--------------|
| `= /api/documents/generate` | proxy → :3010 | 300s timeout, 1M body |
| `= /api/jobs` | proxy → :3010 | 240s timeout (URL import: fetch + browser + 2 AI calls), 10M body |
| `~ ^/api/auth/(login\|signup\|verify-email\|resend-verification)$` | proxy → :3010 | `limit_req zone=jobapply_auth burst=10 nodelay` (10 r/min per IP, 429), 64k body |
| `/api/*` | proxy → :3010 | 120s read/send timeout, 10M body |
| `/resumes/*` | `return 404` | PDFs are private now (authenticated `GET /api/documents/[id]/pdf`) |
| `/_next/static/*` | proxy → :3010 | 365d cache, immutable |
| `/docs/*` | deny all, return 404 | N/A |
| `/*` | proxy → :3010 | WebSocket support |

### Security Headers

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'` (deliberately no `script-src`, so Google Ads / Meta Pixel keep working)
- `X-Powered-By` removed (`poweredByHeader: false`)

**Rule**: nginx drops server-level `add_header`s in any `location` that has its own `add_header`, so such locations (e.g. `/_next/static/`) must repeat the security headers.

### Cloudflare real client IP

The site is behind Cloudflare. `include /etc/nginx/snippets/cloudflare-realip.conf;` (Cloudflare ranges from cloudflare.com/ips + `real_ip_header CF-Connecting-IP`) makes `$remote_addr` the real visitor IP, which feeds `X-Real-IP` and `limit_req`. App code must use `X-Real-IP` (`getClientIp()` in `src/lib/rate-limit.ts`), never the first `X-Forwarded-For` entry. Refresh the snippet if Cloudflare changes its ranges.

### SSL

Let's Encrypt via Certbot. Auto-managed. HTTP → HTTPS 301 redirect.

```bash
# After nginx config changes
nginx -t && systemctl reload nginx
```

---

## Environment Variables

**File**: `/var/www/jobapply/.env`

| Variable | Purpose |
|----------|---------|
| `JWT_SECRET` | JWT signing key — **required**, min 32 chars (app refuses tokens without it) |
| `CLAUDE_API_KEY` | Claude API for document generation (`claude-sonnet-5-5`) |
| `OPENAI_API_KEY` | gpt-6-luna for AI Judge, job import extraction, resume import |
| `JSEARCH_API_KEY` | RapidAPI JSearch |
| `STRIPE_SECRET_KEY` | Stripe payments |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signature verification |
| `REXSET_API_KEY` | Rexset email API |
| `DB_SOCKET` | MySQL socket path (default: `/var/lib/mysql/mysql.sock`) |
| `DB_USER` | Database user (use a dedicated user scoped to the app database) |
| `DB_PASSWORD` | Database password |
| `DB_NAME` | Database name (default: `jobapply`) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe client-side key |

**Important**: After changing `.env`, restart PM2 with `--update-env` flag.

`.env` permissions: mode 660; no access for "other".

---

## File Storage

| Path | Purpose |
|------|---------|
| `/var/www/jobapply/storage/resumes/` | Generated PDF files (private, gitignored, not backed up — re-renderable from DB) |
| `/var/www/jobapply/drizzle/` | Schema baseline SQL (versioned) |
| `/var/www/jobapply/.env` | Environment variables |
| `/var/www/jobapply/docs/` | Knowledge base documentation (blocked by nginx) |

---

## Server Notes

- **MariaDB** is not reachable from the internet; the app user only has local access.
- **Disk**: staged deploys keep one extra build (`.next-previous`); keep an eye on free space.
- **Shell**: `rm` is aliased to interactive mode on this server — use `\rm -f` in scripts.
- **Backups**: the database and config are backed up nightly; user media/PDFs are not backed up.
