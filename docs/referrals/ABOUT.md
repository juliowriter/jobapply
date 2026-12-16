# Referral System Overview

How the referral program works. Reference when modifying referral logic, bonuses, or anti-abuse mechanics.

---

## Referral Flow

1. User gets unique `referralCode` (8 hex chars) at signup
2. Referral link: `https://jobapply.tayon.ai/ref/[code]`
3. `/ref/[code]` renders a public landing page showing referrer's first name + feature highlights
4. CTA redirects to `/signup?ref=[code]`
5. At signup, `referralCode` is validated against `users.referralCode`
6. Referred user's `referredById` set to referrer's `users.id`

---

## Credit Bonuses

| Event | Recipient | Amount |
|-------|-----------|--------|
| Signup (normal) | New user | 25 credits |
| Signup (referred) | New user | 50 credits |
| Referral bonus | Referrer | 50 credits |

Bonuses are granted when the new user verifies their email (`/api/auth/verify-email`), and only on their first verification — re-verifying after an email change grants nothing.

---

## Cooldown Mechanics

**Purpose**: Prevents referral abuse by delaying bonuses after a threshold.

### How It Works

1. `grantReferralBonus()` in `src/lib/credits.ts` runs in **one transaction** that first locks the referrer row (`SELECT ... FOR UPDATE`), so concurrent signups are serialized and each sees the previous grants
2. If referrer has earned >= 250 credits in `referral_bonus` transactions:
   - New bonus is created with `pendingUntil = NOW + 48 hours`
   - Credits are NOT added to balance yet
   Otherwise the balance update and ledger row are written in the same transaction.
3. `releasePendingCredits(userId)` is called on every `/api/auth/me` request
4. If `pendingUntil` has passed, credits are released (added to balance, `pendingUntil` cleared). The due rows are read with `SELECT ... FOR UPDATE`, so parallel `/api/auth/me` calls (several components call it on page load) release each pending bonus exactly once.

### Constants (`src/lib/credits.ts`)

| Constant | Value |
|----------|-------|
| `REFERRAL_BONUS_THRESHOLD` | 250 credits |
| `REFERRAL_PENDING_HOURS` | 48 hours |

---

## Social Sharing

The referrals dashboard (`/dashboard/referrals`) includes share buttons for:
WhatsApp, Facebook, X (Twitter), LinkedIn, Reddit, SMS, Email

---

## Onboarding Integration

Step 4 of the onboarding wizard promotes the referral program with the user's referral link and share buttons.

---

## Sidebar Banner

A dismissible referral banner appears in the sidebar for non-admin users, promoting the referral program. Admin users do not see this banner.
