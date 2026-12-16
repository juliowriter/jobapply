# Authentication API

All auth-related API endpoints. Reference when modifying login/signup flows or building auth-dependent features.

---

## POST `/api/auth/login`

**Auth**: Public

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `email` | string | Yes | Login email |
| `password` | string | Yes | Password |

**Response**: `{ success: true }` — Sets `jobapply_token` cookie

Email is lowercased before lookup.

**Errors**: 400 (missing fields / bad JSON), 401 (invalid credentials), 403 `{ needsVerification: true, email }` (email not verified yet — UI redirects to `/verify`), 429 (rate limited: 10/15min per email, 30/15min per IP, plus nginx `jobapply_auth`)

---

## POST `/api/auth/logout`

**Auth**: Public

**Response**: `{ success: true }` — Removes auth + impersonation cookies

---

## GET `/api/auth/me`

**Auth**: requireAuth

**Response**:
```json
{
  "id": 1,
  "name": "John Doe",
  "email": "john@example.com",
  "isAdmin": false,
  "credits": 25,
  "currentTitle": "Software Engineer",
  "onboardingCompleted": true,
  "tourCompleted": true,
  "referralCode": "a1b2c3d4",
  "blockedAt": null,
  "blockReason": null
}
```

**Side effect**: Calls `releasePendingCredits()` to release matured referral bonuses.

---

## POST `/api/auth/signup`

**Auth**: Public

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name` | string | Yes | Full name |
| `email` | string | Yes | Email (validated, max 255) |
| `password` | string | Yes | Min 8 characters |
| `referralCode` | string | No | Referrer's code |
| `agreedToTerms` | boolean | Yes | Must be true |
| `deviceSignals` | object | No | `{screenResolution, timezone, language, platform}` |

**Response** (201): `{ needsVerification: true, email }` — No cookie, no credits yet. UI redirects to `/verify`.

**Logic**:
1. Rate limit: 5 signups/hour per client IP (`X-Real-IP`)
2. Blocks disposable email domains
3. Duplicate check on `email` OR `normalized_email` (Gmail aliases detected in both directions)
4. Validates referral code if provided
5. In one transaction: creates user (`emailVerified: false`, `normalized_email`, verification code) and stores device signals (lengths clamped to column sizes)
6. Sends the verification email (Rexset)

Signup bonus (25 credits, or 50 if referred) and the referrer's 50-credit bonus are granted in `verify-email`.

**Errors**: 400 (validation), 409 (email exists), 429 (rate limited)

---

## POST `/api/auth/verify-email`

**Auth**: Public

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `email` | string | Yes | Account email |
| `code` | string | Yes | 6-digit verification code |

**Response**: `{ success: true }` — Sets auth cookie; grants signup + referral bonuses on the first verification only.

**Already verified**: `{ success: true, alreadyVerified: true }` with **no** cookie (UI sends the user to `/login`).

**Errors**: 400 "Invalid verification code" (also returned for unknown emails), 400 expired / invalidated code (5 wrong attempts invalidate it), 429 (30/15min per IP)

---

## POST `/api/auth/resend-verification`

**Auth**: Public

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `email` | string | Yes | Account email |

**Response**: `{ success: true }`

Generates a new code (`crypto.randomInt`, 30-min TTL) and resets the attempt counter. Unknown and already-verified emails get the same `{ success: true }` response.

**Rate limit**: 3 per email per hour + 10 per IP per hour (`src/lib/rate-limit.ts`).

---

## GET `/api/account`

**Auth**: requireAuth

**Response**: `{ email }` — Returns login email only.

---

## PUT `/api/account`

**Auth**: requireAuth

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `email` | string | No | New login email |
| `currentPassword` | string | Yes (for any change) | Current password |
| `newPassword` | string | If changing password | Min 8 characters |

**Response**: `{ success: true }`, or `{ success: true, needsVerification: true, email }` after an email change.

**Logic**:
- Both changes require `currentPassword`.
- Password change: revokes all other sessions (`token_version` bump) and re-issues the current cookie.
- Email change: format + disposable + Gmail-alias uniqueness checks, sets `emailVerified=false` with a new code, revokes all sessions, clears the cookie, and emails the code. The user signs back in by verifying at `/verify` (no second welcome bonus).
