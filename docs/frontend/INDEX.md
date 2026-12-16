# Frontend

Next.js 16 App Router pages (React 19), React components, onboarding wizard, tutorial system, and guided tour.

## Documents

| Document | Description |
|----------|-------------|
| [PAGES.md](PAGES.md) | All 25 pages: route paths, auth requirements, key features, admin vs user views |
| [COMPONENTS.md](COMPONENTS.md) | All components: UI primitives (shadcn), layout (sidebar/shell), onboarding, tutorial tabs, tour overlay |
| [ONBOARDING.md](ONBOARDING.md) | 4-step onboarding wizard, guided tour system, 10-tab tutorial modal |

## Quick Reference

- **Styling**: Tailwind CSS + shadcn/ui + lucide-react icons
- **State**: React state, server-fetched (zustand was removed — it was unused)
- **Fetching**: `src/lib/api-client.ts` — `apiFetch()` (throws `ApiError` on non-2xx, redirects to `/login` on 401), `errorMessage()`, `fetchOrAlert()` (admin mutations)
- **Error boundaries**: `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx`, `src/app/dashboard/loading.tsx`
- **Server components** using auth: `await getCurrentUser()` (async in Next 16)
- **Tracking**: Google Ads (AW-17353791966) + Meta Pixel (2629219497401632)
- **Mobile**: Responsive with hamburger sidebar menu
