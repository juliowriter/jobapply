# Frontend Components

All React components organized by directory. Reference when modifying UI or adding new features.

---

## UI Primitives (`src/components/ui/`)

shadcn/ui-style components with Tailwind CSS + class-variance-authority.

| Component | File | Variants/Notes |
|-----------|------|---------------|
| Button | `button.tsx` | Variants: default, destructive, outline, secondary, ghost, link. Sizes: default, sm, lg, icon |
| Input | `input.tsx` | Supports file upload |
| Textarea | `textarea.tsx` | Standard textarea |
| Card | `card.tsx` | Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter |
| Badge | `badge.tsx` | Variants: default, secondary, destructive, outline, success, warning |
| Select | `select.tsx` | Dropdown select |
| ProgressSteps | `progress-steps.tsx` | Multi-step progress indicator (used for search, import) |
| WizardStepper | `wizard-stepper.tsx` | Step indicator with icons and labels (used for onboarding) |

---

## Layout (`src/components/layout/`)

### Sidebar (`sidebar.tsx`)

Main navigation component. Mobile-responsive with hamburger menu.

- Shows user credit balance
- Two nav sets: regular user vs admin (see `docs/admin/ABOUT.md`)
- Includes logout button
- Updates credits dynamically on route change
- Footer: "Powered by Tayon.ai — Tayon INC — All rights reserved"
- Branding: "by Tayon.ai" on logo

### DashboardShell (`dashboard-shell.tsx`)

Wraps all dashboard content:
- Sidebar component
- Impersonation banner (orange, if admin viewing as user)
- Blocked account banner (red, if user blocked)
- Tutorial modal system
- Dismissible referral banner (non-admin users only)

---

## Onboarding (`src/components/onboarding/`)

4 step components for the onboarding wizard at `/dashboard/onboarding`:

| Step | Component | Description |
|------|-----------|-------------|
| 0 | `profile-step.tsx` | Choose: upload resume PDF or manual entry. Import calls `/api/profile/import-resume?onboarding=1` (free) |
| 1 | `search-step.tsx` | Configure first search: job titles, locations, work types. Prefills from profile if available |
| 2 | `complete-step.tsx` | Congratulations screen with checkmarks |
| 3 | `referral-step.tsx` | Referral link + share buttons |

---

## Tutorial (`src/components/tutorial/`)

### TutorialModal (`tutorial-modal.tsx`)

Modal with 10 tabs, each a step-by-step guide:

| Tab | File | Topic |
|-----|------|-------|
| 0 | `tabs/create-profile.tsx` | Create Your Profile |
| 1 | `tabs/configure-search.tsx` | Configure Your Search |
| 2 | `tabs/run-search.tsx` | Run a Search |
| 3 | `tabs/check-listings.tsx` | Check Job Listings |
| 4 | `tabs/discard-listings.tsx` | Discard Job Listings |
| 5 | `tabs/track-applications.tsx` | Track Applications |
| 6 | `tabs/access-documents.tsx` | Access Documents |
| 7 | `tabs/get-free-credits.tsx` | Get Free Credits |
| 8 | `tabs/buy-credits.tsx` | Buy Credits |
| 9 | `tabs/change-password.tsx` | Change Password |

Opened via `window.dispatchEvent(new Event("open-tutorial"))`. Escape key closes. Body scroll locked.

### TutorialTrigger (`tutorial-trigger.tsx`)

Button component to open the tutorial modal. Shown on dashboard.

---

## Tour (`src/components/tour/`)

Guided overlay system using `data-tour` attributes on sidebar nav items.

| Component | Description |
|-----------|-------------|
| `tour-provider.tsx` | Context provider managing tour state |
| `tour-overlay.tsx` | Highlight overlay for tour steps (e.g., `dashboard-stats`) |

---

## App Demo (`src/components/app-demo.tsx`)

~600-line demo component for the about page. Renders interactive feature previews.

---

## API Client (`src/lib/api-client.ts`)

- `apiFetch<T>(url, init)` — JSON fetch for `/api` routes; sets `Content-Type` for string bodies, throws `ApiError { status, data }` with the server's `error` message on non-2xx, redirects to `/login` on 401, status 0 on network failure
- `errorMessage(err, fallback)` — user-facing message for any thrown error
- `fetchOrAlert(url, init)` — returns the `Response` but `window.alert`s the server error on failure (admin pages)

Used by: `dashboard/applications`, `dashboard/applications/[id]`, `dashboard/credentials`, `dashboard/profile`, `dashboard/admin/plans`, `dashboard/admin/users`.
