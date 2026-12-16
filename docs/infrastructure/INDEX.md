# Infrastructure

Server deployment, external service integrations, and web scraping utilities.

## Documents

| Document | Description |
|----------|-------------|
| [DEPLOYMENT.md](DEPLOYMENT.md) | CentOS 9 server: Node.js v24, PM2 config, nginx reverse proxy, SSL, env vars, build process |
| [SERVICES.md](SERVICES.md) | External services: Rexset email API, Puppeteer/Chromium (PDF + scraping), OpenAI API, Stripe, RapidAPI |

## Quick Reference

- **Server**: CentOS 9, Node.js v24
- **Framework**: Next.js 16.4 (Turbopack), React 19
- **Deploy**: `npm run deploy` (`scripts/deploy.sh`: staged build, smoke test, swap, reload, auto-rollback)
- **Process manager**: PM2, process name `jobapply`, port 3010 bound to `127.0.0.1`; `pm2-logrotate` server-wide
- **Web server**: nginx reverse proxy with Let's Encrypt SSL, behind Cloudflare (real IP snippet `/etc/nginx/snippets/cloudflare-realip.conf`)
- **Domain**: `jobapply.tayon.ai`
- **Chromium**: `/usr/bin/chromium-browser`, launched via `withBrowser()` (`src/lib/browser.ts`, max 2 concurrent)
