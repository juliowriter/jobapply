# Admin

Admin-only interface: separate dashboard with platform stats, user management (block/verify/impersonate/delete), credit plan CRUD, and credit rate configuration.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Admin UI overview: separate sidebar/dashboard, platform stats, user management features, impersonation system |
| [API.md](API.md) | Admin endpoints: users CRUD (block/verify/delete/impersonate), plans CRUD, credit rates, stop-impersonate |

## Quick Reference

- **Guard**: `requireAdmin(req)` from `src/lib/admin-auth.ts`
- **Flag**: `isAdmin` boolean on `users` table
- **Sidebar**: Dashboard, Users, Credit Plans, Credit Rates, Credentials, Account
- **No user features**: Admins don't see jobs, profile, credits, referrals, documents
