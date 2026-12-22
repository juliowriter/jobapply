# Frontend Pages

All 25 pages with route paths, auth requirements, and key features.

---

## Public Pages

| Route | File | Description |
|-------|------|-------------|
| `/` | `src/app/page.tsx` | Redirects: auth users → `/dashboard`, unauth → `/login` |
| `/login` | `src/app/login/page.tsx` | Email/password login form; unverified accounts are redirected to `/verify` |
| `/signup` | `src/app/signup/page.tsx` | Account creation with terms checkbox, referral code, device signals, conversion tracking |
| `/verify` | `src/app/verify/page.tsx` | 6-digit email verification (required after signup and after a login-email change); resend button |
| `/about` | `src/app/about/page.tsx` | About page with feature overview |
| `/privacy` | `src/app/privacy/page.tsx` | Privacy Policy (Tayon INC) |
| `/terms` | `src/app/terms/page.tsx` | Terms of Use (Tayon INC) |
| `/ref/[code]` | `src/app/ref/[code]/page.tsx` | Referral landing (server-side): validates code, shows referrer name, feature cards, signup CTA |

---

## Dashboard Pages (Auth Required)

### Layout

- `src/app/dashboard/layout.tsx` — Requires auth, wraps in `DashboardShell` (sidebar + banners)

### User Pages

| Route | File | Key Features |
|-------|------|-------------|
| `/dashboard` | `src/app/dashboard/page.tsx` | **User**: stat cards (jobs, apps, searches, high-match), pipeline chart, recent items. **Admin**: platform-wide stats, signup table |
| `/dashboard/jobs` | `src/app/dashboard/jobs/page.tsx` | Job list with filters (workType, source, interested, applied, hidden), sorting, pagination, Missing Skills panel with free re-check (`src/components/missing-skills.tsx`). Filter persistence via URL params |
| `/dashboard/jobs/[id]` | `src/app/dashboard/jobs/[id]/page.tsx` | Job detail: description, match score, AI reasoning, must-have checklist, action buttons (Interested, Generate Resume/CL) |
| `/dashboard/applications` | `src/app/dashboard/applications/page.tsx` | Application list with status filters, company/date display |
| `/dashboard/applications/[id]` | `src/app/dashboard/applications/[id]/page.tsx` | Application detail: status management, timeline events, linked documents |
| `/dashboard/documents` | `src/app/dashboard/documents/page.tsx` | Generated documents list with type/version/date. Edit, download PDF, delete actions |
| `/dashboard/documents/[id]/edit` | `src/app/dashboard/documents/[id]/edit/page.tsx` | Document HTML editor with PDF download |
| `/dashboard/profile` | `src/app/dashboard/profile/page.tsx` | Profile editor: personal info, resume import, skills CRUD, experience CRUD, education CRUD |
| `/dashboard/search-configs` | `src/app/dashboard/search-configs/page.tsx` | Search config management: create/edit configs, run search with progress, AI instructions |
| `/dashboard/credentials` | `src/app/dashboard/credentials/page.tsx` | API key status display (Claude, JSearch configured in .env) |
| `/dashboard/credits` | `src/app/dashboard/credits/page.tsx` | Balance, purchase plans, transaction history, credit rates table |
| `/dashboard/account` | `src/app/dashboard/account/page.tsx` | Change login email (asks for current password; signs out and redirects to `/verify` for the new address), change password (min 8; other sessions are logged out) |
| `/dashboard/onboarding` | `src/app/dashboard/onboarding/page.tsx` | 4-step wizard: Profile → Search → Ready → Referral |
| `/dashboard/referrals` | `src/app/dashboard/referrals/page.tsx` | Referral stats, share buttons, referred users list |

### Admin Pages

| Route | File | Key Features |
|-------|------|-------------|
| `/dashboard/admin/users` | `src/app/dashboard/admin/users/page.tsx` | User management: search, filter (flagged/unverified/blocked/pending), expand for score/signals/flags/transactions, block/verify/delete/impersonate |
| `/dashboard/admin/plans` | `src/app/dashboard/admin/plans/page.tsx` | Credit plan CRUD table |
| `/dashboard/admin/rates` | `src/app/dashboard/admin/rates/page.tsx` | Credit rate + search tier editor |

---

## Source Names Hidden

Internal API source names (jsearch, weworkremotely) are hidden from all user-facing UI. Himalayas and stored Remotive jobs show a "via ..." link, as their terms require (`SourceCredit`). Publisher names (Indeed, LinkedIn, etc.) shown instead. Admin pages (Credentials) still show source names.

---

## Filter Persistence

Job list filters (workType, source, interested, applied, hidden, search) persist via URL search params across navigation. Active filters shown in a banner at top of list with "Clear all" button.

---

## Conversion Tracking

Signup page fires:
- **Google Ads**: `gtag("event", "conversion", {send_to: "AW-17353791966/..."})` 
- **Meta Pixel**: `fbq("track", "CompleteRegistration")`

---

## Error, 404 and Loading States

| File | Purpose |
|------|---------|
| `src/app/error.tsx` | Route error boundary: "Something went wrong" with Try again / Go to dashboard |
| `src/app/global-error.tsx` | Root-layout failure fallback (own `<html>`/`<body>`, inline styles) |
| `src/app/not-found.tsx` | 404 page |
| `src/app/dashboard/loading.tsx` | Skeleton while dashboard routes load |

Pages hardened to handle API errors (no crash on `{error}` bodies, visible error messages): applications list and detail (404 → "doesn't exist" + back button; `saving` always reset), credentials, profile (each list falls back to `[]`, save failures show the server's validation message), admin plans/users (mutations use `fetchOrAlert`). Login redirects to `/verify` when the API returns `needsVerification`; `/verify` sends already-verified accounts to `/login`.
