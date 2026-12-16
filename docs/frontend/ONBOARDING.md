# Onboarding & Tutorial System

New user onboarding wizard, guided tour, and in-app tutorial. Reference when modifying the first-run experience.

---

## Onboarding Wizard (`/dashboard/onboarding`)

4-step wizard with `WizardStepper` progress indicator.

### Step 0: Profile Setup

Two paths:
- **Upload resume**: PDF file → `/api/profile/import-resume?onboarding=1` (free during onboarding). Shows ProgressSteps during extraction.
- **Manual entry**: Current title, years of experience, location, preferred work type, professional summary.

### Step 1: Search Config

Prefills job titles and location from profile data if available. Collects:
- Config name
- Job titles (required)
- Locations
- Work types (checkboxes)
- Exclude clearance jobs (default: true)

Creates search config via `POST /api/search-configs`.

### Step 2: Ready

Congratulations screen with checkmarks for completed profile and search config. "Continue" button.

### Step 3: Referral

Shows user's referral link and social share buttons. Promotes the "invite friends, earn credits" program.

### Completion

Calls `PUT /api/profile/onboarding` with `{onboardingCompleted: true}`.

---

## Guided Tour

Context-based overlay system that highlights sidebar navigation items.

### Components

- **TourProvider** (`src/components/tour/tour-provider.tsx`): React context managing tour step state
- **TourOverlay** (`src/components/tour/tour-overlay.tsx`): Visual overlay with spotlight on `data-tour` attributed elements

### How It Works

1. Sidebar nav items have `data-tour="dashboard-stats"` etc. attributes
2. TourProvider tracks current step
3. TourOverlay renders a dark overlay with a cutout around the highlighted element
4. User clicks through steps
5. On completion: `PUT /api/profile/onboarding` with `{tourCompleted: true}`

---

## Tutorial Modal

10-tab in-app help system accessible from the dashboard.

### Opening

```typescript
window.dispatchEvent(new Event("open-tutorial"));
```

Triggered by TutorialTrigger button on the dashboard page.

### Behavior

- Tab navigation for 10 topics
- Escape key closes modal
- Body scroll locked while open
- Each tab is a separate component in `src/components/tutorial/tabs/`

### Topics

1. Create Your Profile
2. Configure Your Search
3. Run a Search
4. Check Job Listings
5. Discard Job Listings
6. Track Applications
7. Access Documents
8. Get Free Credits
9. Buy Credits
10. Change Password
