# Admin System Overview

How the admin interface works. Reference when adding admin features or modifying the admin UI.

---

## Separate UI

Admin users (`isAdmin = true`) see a completely different interface:

### Admin Sidebar

- Dashboard (platform stats)
- Users (user management)
- Credit Plans (CRUD)
- Credit Rates (cost configuration)
- Credentials (API key status)
- Account (settings)
- Sign Out

**Not shown to admins**: Job Listings, Applications, Search Configs, Profile, Documents, Credits, Refer & Earn, referral banner.

---

## Admin Dashboard (`/dashboard`)

Platform-wide analytics instead of user dashboard:

### Signup Stats
- Today, last 7 days, this month, last month

### Platform Stats
- Total users, unverified count, fraud flags (linked to users page), blocked users (linked)

### Credit Stats
- Total purchased, total spent, estimated revenue, free credits given

### Activity Stats
- Documents generated, searches run (total + this week)

### Recent Signups
- Last 10 users with verification and blocked status badges

---

## User Management (`/dashboard/admin/users`)

### Search & Filter
- Search by name/email
- Filter by: all, flagged, unverified, blocked, pending credits

### Expanded User View
- Account score (0-100) with category breakdown
- Signup signals (IP, user agent, screen, timezone, language, platform)
- Fraud flags (with resolve button per flag)
- Transaction history (last 100)
- Referral stats (count, total credits)

### Actions

| Action | Method | Description |
|--------|--------|-------------|
| Block | PATCH | Sets `blockedAt` + `blockReason`. User sees red banner. |
| Unblock | PATCH | Clears block. |
| Verify Email | PATCH | Sets `emailVerified = true`, grants signup + referral bonuses. |
| Credit Adjust | PATCH | Add/deduct credits with admin reason. |
| Toggle Admin | PATCH | Set/unset `isAdmin` flag. |
| Impersonate | POST | View app as this user (see below). |
| Delete | DELETE | Permanent removal of all user data. |

### Delete Safety

Cascading delete in FK-safe order via database transaction:
1. Generated documents → application events → applications
2. Search runs → job listings → search configs
3. Skills → work experience → education
4. Source credentials → credit transactions → fraud flags → signup signals
5. User record

Cannot delete self.

---

## Impersonation

See `docs/authentication/ABOUT.md` for the full impersonation flow (backup cookie, token swap, stop-impersonate).

---

## Credit Rate Management (`/dashboard/admin/rates`)

Admins can edit:
- **Service rates**: Cost per action (resume, cover letter, import, search)
- **Search tiers**: Graduated cost based on new AI-approved jobs

Changes take effect after 60-second cache expiry (`invalidateRatesCache()` called on save).
