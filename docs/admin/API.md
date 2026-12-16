# Admin API

All admin-only endpoints. All require `requireAdmin(req)` unless noted.

---

## Users

### GET `/api/admin/users`

Returns all users with aggregated stats: `id, name, email, credits, isAdmin, emailVerified, blockedAt, createdAt, referralBonusTotal, referralCount, fraudFlagCount, pendingCredits`

### GET `/api/admin/users/[id]`

Returns full user detail with:
- `transactions[]` (last 100)
- `fraudFlags[]`
- `signupSignals` (device info)
- `accountScore` (calculated via `calculateAccountScore()`)

### PATCH `/api/admin/users/[id]`

| Parameter | Type | Description |
|-----------|------|-------------|
| `creditAdjustment` | int | Credits to add (positive) or deduct (negative); whole number, abs ≤ 1,000,000 (400 otherwise). Negative adjustments run in a parameterized transaction and floor the balance at 0 |
| `reason` | string | Reason for adjustment |
| `isAdmin` | boolean | Toggle admin status |
| `resolveFlagId` | int | Mark fraud flag as resolved |
| `block` | boolean | Block (`true`) or unblock (`false`) user |
| `blockReason` | string | Required when blocking |
| `verifyEmail` | boolean | Manually verify email + grant bonuses (conditional update; bonuses granted at most once) |

### DELETE `/api/admin/users/[id]`

Permanently deletes user and all associated data. Cannot delete self. Uses transaction for FK-safe cascading delete.

---

## Impersonation

### POST `/api/admin/users/[id]/impersonate`

Saves admin token as backup, issues new token for target user (carrying the target's `token_version`). Cannot impersonate self or other admins. Logs `[audit] admin X started impersonating user Y`.

**Response**: `{ success: true, userId, userName }`

### POST `/api/admin/stop-impersonate`

**Auth**: Uses backup cookie (not requireAdmin)

Restores admin token from backup cookie.

---

## Credit Plans

### GET `/api/admin/plans`
Returns all plans ordered by `sortOrder`.

### POST `/api/admin/plans`
Create plan with `name`, `credits`, `priceCents`, optional `sortOrder`.

### PATCH `/api/admin/plans/[id]`
Update: `name`, `credits`, `priceCents`, `isActive`, `sortOrder`.

### DELETE `/api/admin/plans/[id]`
Soft delete (sets `isActive = false`).

---

## Credit Rates

### GET `/api/admin/credit-rates`

Returns `rates[]` and `tiers[]` with current values.

### PATCH `/api/admin/credit-rates`

| Parameter | Type | Description |
|-----------|------|-------------|
| `rates[]` | array | `[{id, credits}]` to update |
| `tiers[]` | array | `[{id, minJobs, maxJobs, credits}]` to update |

Invalidates rates cache after update.

---

## Credentials

### GET `/api/credentials`

**Auth**: requireAuth + isAdmin check

Returns `{ claude: boolean, jsearch: boolean }` — whether API keys are configured in env vars.
