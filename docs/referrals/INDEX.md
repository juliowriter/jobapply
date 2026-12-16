# Referrals

User referral system with unique codes, credit bonuses, cooldown mechanics, and social sharing.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Referral flow: code generation, bonus amounts, 48h cooldown after 250 credits threshold, pending release |
| [API.md](API.md) | Referrals endpoint: stats, referred users list, referral code auto-generation |

## Quick Reference

- **Referral code**: 8 hex chars, auto-generated at signup
- **Referral link**: `/ref/[code]` → public landing page → `/signup?ref=[code]`
- **Referred user bonus**: 50 credits (vs 25 normal)
- **Referrer bonus**: 50 credits (pending after 250 cumulative)
- **Cooldown**: 48h pending period after earning 250+ in referral bonuses
- **When granted**: on the referred user's first email verification
- **Concurrency**: grant and release both use row locks (`FOR UPDATE`) — no double payouts
