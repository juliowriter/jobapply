# Authentication Overview

How authentication works across the application: JWT tokens, cookie management, proxy route protection, session revocation, email verification, rate limiting, admin roles, and impersonation. Reference when modifying auth flows or adding new protected routes.

---

## JWT Token Flow

1. User logs in (or verifies their email) → server creates JWT via `createToken(userId, tokenVersion)` using `jsonwebtoken`; payload `{ userId, tv }`
2. Token set as HttpOnly cookie `jobapply_token` (Secure, SameSite=Strict, 7-day expiry) via `await setAuthCookie()`
3. Every request includes cookie automatically
4. API routes call `await requireAuth(req)` → verifies signature → loads `users.token_version` → 401 if the user no longer exists or `tv` doesn't match (revoked session)
5. Admin routes call `await requireAdmin(req)` → `requireAuth()` + DB check for `isAdmin` flag → 403 if not admin

`JWT_SECRET` is required (min 32 chars). There is no fallback secret: `src/lib/auth.ts` throws and `src/proxy.ts` rejects all tokens if it is missing.

### Session Revocation (`users.token_version`)

- `revokeSessions(userId)` increments `token_version`; every existing JWT for that user stops working.
- Password change (`PUT /api/account`): revokes other sessions, re-issues a cookie for the current one.
- Login email change: requires current password, revokes all sessions and logs the user out until the new address is verified.
- Tokens issued before this column existed have no `tv` and are treated as version 0.

**Key files**:
- `src/lib/auth.ts` — Token creation, verification, cookie helpers, `requireAuth()`
- `src/lib/admin-auth.ts` — `requireAdmin()` (wraps `requireAuth()` + DB check)

---

## Proxy (route protection)

**File**: `src/proxy.ts` (Next 16 renamed `middleware.ts` → `proxy.ts`)

Checks the JWT signature before requests reach pages/routes. Uses the `jose` library. It only verifies the signature; revocation (`token_version`) is enforced by `requireAuth()` in the API routes.

### Public Routes (no auth)

- `/login`, `/signup`, `/verify`, `/privacy`, `/terms`, `/about`
- `/ref/*` (referral landing pages)
- `/api/auth/login`, `/api/auth/signup`, `/api/auth/verify-email`, `/api/auth/resend-verification`
- `/api/stripe/webhook`
- `/_next/*`, `/favicon*`

(`/resumes/*` is no longer public — generated PDFs are private, see `docs/documents/ABOUT.md`.)

### Protected Routes

- `/dashboard/*` — Redirects to `/login` if no valid token
- `/api/*` (except public above) — Returns 401 JSON if no valid token

---

## Password Handling

- **Hashing**: bcrypt with 10 rounds (`hashPassword()` in `src/lib/auth.ts`)
- **Verification**: `verifyPassword(password, hash)` using bcrypt compare
- **Minimum**: 8 characters at signup and password change (max 200)
- **Login**: email is lowercased; unknown emails still run a bcrypt compare against a dummy hash (no timing difference)

---

## Email Verification

**Enabled** (re-enabled 2026-11). Signup no longer logs the user in or grants credits.

1. Signup creates the user with `emailVerified=false` and a 6-digit code from `crypto.randomInt` (`src/lib/verification.ts`), 30-min expiry
2. Email sent via Rexset API
3. User enters code at `/verify`; login of an unverified account returns 403 `{ needsVerification: true, email }` and the login page redirects to `/verify`
4. Wrong codes increment `verification_attempts`; after 5 the code is invalidated and a new one must be requested
5. On success: conditional `UPDATE ... WHERE email_verified = 0` (no double bonus on concurrent requests), JWT issued, signup/referral bonus granted **only on the first verification** (`hasReceivedSignupBonus()`), so re-verifying after an email change pays nothing
6. `verify-email` for an already-verified account returns `{ alreadyVerified: true }` and **never issues a session** (previously this allowed logging in as any user with only their email)

Unknown emails get the same "Invalid verification code" response (no account enumeration); `resend-verification` answers `{ success: true }` for unknown and verified emails alike.

## Rate Limiting

- **App** (`src/lib/rate-limit.ts`, in-memory, single PM2 process): login 10/15min per email + 30/15min per IP; verify-email 30/15min per IP (+ 5 attempts per code); resend 3/h per email + 10/h per IP; signup 5/h per IP
- **nginx**: `limit_req zone=jobapply_auth` (10 r/min, burst 10, 429) on `/api/auth/(login|signup|verify-email|resend-verification)`
- Client IP comes from `X-Real-IP` (`getClientIp()`), which nginx sets from Cloudflare's `CF-Connecting-IP`. Never trust the first `X-Forwarded-For` entry.

---

## Admin System

- `isAdmin` boolean on `users` table
- Admin guard: `requireAdmin(req)` checks DB on every request
- Admin users see completely separate sidebar/dashboard (no jobs, profile, credits)
- Admin can toggle `isAdmin` on other users via `/api/admin/users/[id]`

---

## Impersonation

Allows admins to view the app as another user.

1. Admin calls `POST /api/admin/users/[id]/impersonate`
2. Admin's token saved to backup cookie (`jobapply_admin_backup`)
3. New JWT issued for target user
4. Impersonation flag cookie set (`jobapply_impersonating`)
5. Dashboard shows orange "Impersonating" banner
6. `POST /api/admin/stop-impersonate` restores admin token from backup

**Restrictions**: Cannot impersonate self or other admins.

The impersonation JWT carries the target user's `token_version`; `stop-impersonate` re-checks the admin's `isAdmin` and `token_version`. Starting impersonation logs `[audit] admin X started impersonating user Y` to the PM2 log.

---

## Account Blocking

- Admin sets `blockedAt` + `blockReason` via `PATCH /api/admin/users/[id]`
- Blocked users CAN log in and view dashboard (deliberate: the dashboard shows them the block banner)
- Blocked users CANNOT consume credits (all credit-consuming actions return 403)
- `checkCredits()` in `src/lib/credits.ts` checks `blockedAt` before allowing operations
- UI shows persistent red banner with block reason and support contact
