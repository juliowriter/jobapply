# Fraud Prevention

Multi-layered abuse protection: email intelligence, device signals, profile similarity, behavioral scoring, and account blocking.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | All 7 protection layers: disposable email blocking, Gmail normalization, signup signals, email verification, referral cooldown, profile similarity detection, behavioral scoring (0-100), account blocking |

## Quick Reference

- **Disposable emails**: ~110 blocked domains (`src/lib/disposable-emails.ts`)
- **Gmail normalization**: Strips dots + plus aliases (a.b+tag@gmail.com → ab@gmail.com)
- **Account score**: 0-100, calculated in `src/lib/account-score.ts`
- **Fraud flags**: `fraud_flags` table, resolved by admin
- **Approach**: Mostly non-blocking — flag for admin review, not auto-block
