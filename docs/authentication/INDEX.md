# Authentication

JWT-based authentication with HttpOnly cookies, proxy (`src/proxy.ts`) route protection, email verification, session revocation, rate limiting, and admin role system.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Auth flow overview: JWT tokens, cookie management, proxy, session revocation, email verification, rate limits, admin roles, impersonation, account blocking |
| [API.md](API.md) | Auth endpoints: login, logout, signup, me, verify-email, resend-verification, account settings |

## Quick Reference

- **JWT secret**: `JWT_SECRET` env var (required, >=32 chars — no fallback, fails closed), 7-day expiry
- **Cookie**: `jobapply_token` (HttpOnly, Secure, SameSite=Strict, 7 days)
- **Auth guard**: `await requireAuth(req)` from `src/lib/auth.ts` (async: also checks `users.token_version`)
- **Admin guard**: `await requireAdmin(req)` from `src/lib/admin-auth.ts`
- **Cookie helpers** (`setAuthCookie`, `removeAuthCookie`, `getCurrentUser`, ...) are async (Next 16 `cookies()`)
- **Proxy** (`src/proxy.ts`, formerly `middleware.ts`): uses `jose`
- **Rate limiting**: `src/lib/rate-limit.ts` (in-process) + nginx `limit_req` zone `jobapply_auth`
