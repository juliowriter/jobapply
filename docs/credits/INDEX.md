# Credits

Virtual currency system for paid actions. Atomic SQL operations, tiered search costs, Stripe payment integration.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Credit system overview: cost table, atomic deduction, admin bypass, refund logic, tiered search costs |
| [API.md](API.md) | Credits endpoints: balance/transactions, credit rates. Stripe checkout session creation and webhook |
| [PLANS.md](PLANS.md) | 4 credit plans (pricing/credits), Stripe integration details, admin plan CRUD |

## Quick Reference

- **Core file**: `src/lib/credits.ts`
- **Atomic deduction**: `UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?`
- **402 response**: Returned when insufficient credits (UI shows "Buy Credits" link)
- **Admin bypass**: Admins skip credit checks entirely
- **Blocked users**: Cannot consume credits (403)
