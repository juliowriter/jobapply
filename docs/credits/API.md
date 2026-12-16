# Credits & Payments API

Credit balance, transaction history, rates, and Stripe payment endpoints.

---

## GET `/api/credits`

**Auth**: requireAuth

**Response**:
```json
{
  "balance": 25,
  "isAdmin": false,
  "transactions": [
    { "id": 1, "amount": 25, "type": "signup_bonus", "description": "...", "balanceAfter": 25, "createdAt": "...", "pendingUntil": null }
  ],
  "plans": [
    { "id": 1, "name": "Job Explorer", "credits": 25, "priceCents": 499, "isActive": true, "sortOrder": 0 }
  ]
}
```

Returns last 50 transactions and all active plans.

---

## GET `/api/credit-rates`

**Auth**: requireAuth

**Response**:
```json
{
  "rates": [
    { "rateKey": "resume", "credits": 2, "label": "Resume Generation" }
  ],
  "tiers": [
    { "minJobs": 0, "maxJobs": 2, "credits": 0 }
  ]
}
```

---

## POST `/api/stripe/checkout`

**Auth**: requireAuth

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `planId` | int | Yes | Credit plan to purchase |

**Response**: `{ url }` — Redirect user to this Stripe Checkout URL

Creates Stripe Checkout session with inline `price_data` (no pre-created Stripe products). Session metadata includes `userId`, `planId`, `credits`.

---

## POST `/api/stripe/webhook`

**Auth**: Stripe signature verification (not JWT)

Handles `checkout.session.completed` events:
1. Verifies `stripe-signature` header against `STRIPE_WEBHOOK_SECRET`
2. Extracts `userId`, `credits` from session metadata
3. Calls `addCredits()` with `stripeSessionId` for idempotency
4. Duplicate session IDs are ignored (no double-credit), enforced by the UNIQUE `idx_tx_stripe` index even for concurrent deliveries
5. If `STRIPE_WEBHOOK_SECRET` is missing the route returns 500 (fails closed; never verifies against an empty secret)
