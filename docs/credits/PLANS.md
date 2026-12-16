# Credit Plans

Purchasable credit packages and their Stripe integration.

---

## Available Plans

| Plan | Credits | Price | Sort Order |
|------|---------|-------|------------|
| Job Explorer | 25 | $4.99 | 0 |
| Job Hunter | 60 | $9.99 | 1 |
| Job Crusher | 150 | $19.99 | 2 |
| Offer Magnet | 500 | $49.99 | 3 |

Plans are stored in `credit_plans` table and managed by admins at `/dashboard/admin/plans`.

---

## Stripe Integration

- **Mode**: Inline `price_data` on checkout sessions (no pre-created Stripe products/prices)
- **Webhook**: `checkout.session.completed` → credits added to user
- **Idempotency**: `stripeSessionId` on `credit_transactions` prevents double-crediting
- **Env vars**: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- **Success URL**: `/dashboard/credits?success=1`
- **Cancel URL**: `/dashboard/credits?canceled=1`

---

## Admin Plan Management

### GET `/api/admin/plans`
Returns all plans ordered by `sortOrder`.

### POST `/api/admin/plans`
| Parameter | Type | Required |
|-----------|------|----------|
| `name` | string | Yes |
| `credits` | int | Yes |
| `priceCents` | int | Yes |
| `sortOrder` | int | No |

### PATCH `/api/admin/plans/[id]`
Update any field: `name`, `credits`, `priceCents`, `isActive`, `sortOrder`.

### DELETE `/api/admin/plans/[id]`
Soft delete — sets `isActive = false`.
