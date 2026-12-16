# Fraud Prevention Overview

All abuse protection mechanisms. Most are non-blocking (flag for admin review). Reference when adding new fraud checks or reviewing flagged accounts.

---

## Layer 1: Disposable Email Blocking

**File**: `src/lib/disposable-emails.ts`

Blocks signup with ~110 known throwaway email domains (mailinator.com, guerrillamail.com, tempmail.com, etc.).

`isDisposableEmail(email)` checks the domain against a hardcoded `Set`.

---

## Layer 2: Gmail Normalization

**File**: `src/lib/disposable-emails.ts`

Gmail ignores dots and plus-suffixes in addresses. These all deliver to the same inbox:
- `john.doe@gmail.com`
- `johndoe@gmail.com`
- `john.doe+signup@gmail.com`

`normalizeEmail(email)` strips dots and plus aliases for Gmail addresses. The result is stored in `users.normalized_email` (indexed; backfilled for existing users). Signup and login-email changes reject an address whose `email` **or** `normalized_email` already exists, so aliases are caught in both directions (`a.b@gmail.com` vs `ab@gmail.com`).

---

## Layer 3: Signup Signals

**Table**: `signup_signals`

Captures at signup:
- IP address (from `X-Real-IP`, which nginx sets to the real client IP via the Cloudflare real-IP snippet; the client-controlled first `X-Forwarded-For` entry is no longer trusted)
- User agent
- Screen resolution
- Timezone
- Language
- Platform

Stored for admin review. No automated blocking based on signals.

---

## Layer 4: Email Verification

**Enabled** (re-enabled 2026-11). 6-digit `crypto.randomInt` code via Rexset API, 30-minute expiry, 5 wrong attempts invalidate the code, rate-limited resend (3/hour per email, 10/hour per IP). Credits (signup + referral bonus) are granted only on the first verification. Admin can manually verify users (conditional update, bonus granted once). Signup is also limited to 5/hour per IP (app) plus nginx `limit_req` on auth endpoints.

---

## Layer 5: Referral Cooldown

After earning 250+ credits in referral bonuses, new bonuses are held pending for 48 hours. See `docs/referrals/ABOUT.md` for full details.

---

## Layer 6: Profile Similarity Detection

**File**: `src/lib/profile-similarity.ts`

Runs automatically after: profile save, resume import, experience creation.

### Match Types

| Type | How it's detected |
|------|------------------|
| `name` | Case/whitespace-insensitive match with another user |
| `phone` | Normalized (7+ digits extracted) match |
| `profile_email` | Exact `profileEmail` match |
| `work_experience` | 2+ same companies with overlapping date ranges |

### Process

1. `checkProfileSimilarity(userId)` compares user against all other users
2. Matches stored as unresolved flags in `fraud_flags` table
3. Returns `{suspicious: boolean, matches: SimilarityMatch[]}`
4. Admin can view and resolve flags at `/dashboard/admin/users`

---

## Layer 7: Behavioral Scoring

**File**: `src/lib/account-score.ts`

Calculates a 0-100 legitimacy score. Higher = more likely legitimate.

### Scoring Breakdown (max 100)

| Category | Points | Criteria |
|----------|--------|----------|
| Profile completeness | 15 | Has name + title + location |
| Skills | 10 | Has 3+ skills |
| Work experience | 15 | Has 1+ experience entry |
| Education | 5 | Has 1+ education entry |
| Onboarding completed | 5 | Finished onboarding wizard |
| Documents generated | 15 | Generated 1+ resume/cover letter |
| Searches run | 10 | Ran 1+ job search |
| Account age | 10 | Account older than 7 days |
| Stripe purchase | 15 | Made at least 1 payment |

### Usage

`calculateAccountScore(userId)` returns `{total: number, details: Record<string, number>}`.

Displayed on admin user management page. Not used for automated blocking — informational only.

---

## Account Blocking

Admins can block users via `PATCH /api/admin/users/[id]` with `{block: true, blockReason: "..."}`.

### Effect of Blocking

- User **can** log in and view dashboard
- User **cannot** consume credits (all credit operations return 403)
- `checkCredits()` in `src/lib/credits.ts` checks `blockedAt` before allowing operations
- UI shows persistent red banner with block reason and support contact (`support@tayon.ai`)

### Unblocking

`PATCH /api/admin/users/[id]` with `{block: false}` clears `blockedAt` and `blockReason`.
