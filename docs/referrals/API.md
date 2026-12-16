# Referrals API

Referral statistics and referred user tracking.

---

## GET `/api/referrals`

**Auth**: requireAuth

**Response**:
```json
{
  "referralCode": "a1b2c3d4",
  "referralLink": "https://jobapply.tayon.ai/ref/a1b2c3d4",
  "totalReferred": 5,
  "totalCreditsEarned": 250,
  "referrals": [
    {
      "name": "Jane Doe",
      "createdAt": "2024-01-15T...",
      "creditsEarned": 50
    }
  ]
}
```

**Logic**:
- Auto-generates referral code if user doesn't have one
- `totalCreditsEarned`: Sum of `referral_bonus` transactions for this user
- `creditsEarned` per referral is hardcoded to 50
- Queries raw database for aggregated stats
