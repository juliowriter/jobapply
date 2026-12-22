# Credit System Overview

How the credit economy works. Reference when adding new paid actions, modifying costs, or debugging credit issues.

---

## Credit Costs

Costs are configurable via `credit_rates` table (admin-editable at `/dashboard/admin/rates`).

| Action | Default Cost | Rate Key |
|--------|-------------|----------|
| Resume generation | 2 | `resume` |
| Cover letter generation | 2 | `cover_letter` |
| Job URL import | 2 | `url_import` |
| Job file import | 2 | `url_import` |
| Manual job entry | 0 | N/A |
| Resume import (PDF) | 3 | `resume_import` |
| Job search | 0-5 (tiered) | `job_search` |

### Search Credit Tiers

Cost varies based on the number of **new jobs the AI approved** in this run:

| New Jobs | Cost |
|----------|------|
| 0-2 | 0 credits |
| 3-5 | 1 credit |
| 6-10 | 2 credits |
| 11-20 | 3 credits |
| 21-50 | 4 credits |
| 51-100 | 5 credits |

Pre-check requires 5 credits (max possible cost). Actual cost deducted after search completes via `getSearchCreditCost()`. The deduction result is checked: if the balance dropped below the cost while the search ran (e.g. parallel spending), whatever balance remains is charged as a partial charge ("partial charge" in the description) and `creditsCharged` reports the amount actually taken.

---

## Core Functions (`src/lib/credits.ts`)

### `deductCredits(userId, amount, description)`

Atomic SQL: `UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?`

Returns `{success: true, balanceAfter}` or `{success: false, error}`. Cannot go negative.

### `addCredits(userId, amount, type, description, stripeSessionId?)`

Adds credits and creates transaction record. Idempotent for Stripe payments: a pre-check skips known `stripeSessionId`s, and the UNIQUE index `idx_tx_stripe` is the real guard — a concurrent duplicate delivery fails its insert with `ER_DUP_ENTRY`, the transaction (including the balance update) rolls back, and it is treated as already processed.

### `checkCredits(userId, requiredAmount)`

Returns `{sufficient, currentBalance, isAdmin, blocked?, blockReason?}`.
- **Admin**: Always sufficient (bypass).
- **Blocked user**: Returns `{blocked: true}` — caller should return 403.

### `getCreditCost(key)`

Loads cost from `credit_rates` table with 60-second in-memory cache. Falls back to `DEFAULT_COSTS` if no DB entry.

---

## Signup & Referral Bonuses

| Event | Credits | Constants |
|-------|---------|-----------|
| Normal signup | 25 | `FREE_SIGNUP_CREDITS` |
| Referred signup | 50 | `REFERRED_SIGNUP_CREDITS` |
| Referral bonus (to referrer) | 50 | `REFERRAL_BONUS` |

Bonuses are granted only after email verification, and only on the first verification (`hasReceivedSignupBonus()`). See `docs/referrals/` for pending credit mechanics.

## Free Onboarding Resume Import

`POST /api/profile/import-resume?onboarding=1` is free **once**: it atomically claims `users.free_resume_import_used_at` (`UPDATE ... WHERE onboarding_completed = 0 AND free_resume_import_used_at IS NULL`). If the import fails, the claim is released so the user can retry. Later imports cost `resume_import`. `PUT /api/profile/onboarding` only accepts `onboardingCompleted: true` (onboarding can't be reset to farm free imports). The blocked-account check applies to the free path too.

## Admin Adjustments

`PATCH /api/admin/users/[id]` with `creditAdjustment` (whole number, |n| ≤ 1,000,000): positive amounts go through `addCredits()`; negative amounts run in a parameterized transaction (`SELECT ... FOR UPDATE`, balance floored at 0, ledger row records the actual change).

---

## Refunds

Credits are refunded on AI/API failures:
- Document generation: ownership and `docType` are validated **before** charging; every failure after the deduction (DB error, AI error, refusal, truncated output) refunds the full cost
- Job URL/file import extraction failure → 2 credits refunded
- Resume import failure → cost refunded

Refunds use `addCredits()` with type `refund`.

---

## Transaction Types

| Type | Description |
|------|-------------|
| `purchase` | Stripe payment |
| `usage` | Credit consumption |
| `refund` | Failed operation refund |
| `admin_adjustment` | Admin manual credit change |
| `signup_bonus` | Signup welcome credits |
| `referral_bonus` | Referral reward credits |
