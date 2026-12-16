# Applications API

All application-related endpoints. Reference when building application tracking features.

---

## GET `/api/applications`

**Auth**: requireAuth

**Response**: Array of applications with joined job data:
```json
[{
  "id": 1,
  "status": "applied",
  "appliedAt": "2024-01-15T...",
  "notes": "...",
  "offeredSalary": null,
  "createdAt": "...",
  "updatedAt": "...",
  "jobTitle": "Software Engineer",
  "company": "Acme",
  "location": "Remote",
  "workType": "remote",
  "sourceUrl": "https://...",
  "jobListingId": 42
}]
```

Ordered by `updatedAt DESC`. Inner join with `job_listings`.

---

## POST `/api/applications`

**Auth**: requireAuth

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `jobListingId` | int | Yes | Job to track |

**Response** (201): `{ id }`

Creates with status `interested`. Returns existing application if already exists (dedup). Logs initial `status_change` event.

---

## GET `/api/applications/[id]`

**Auth**: requireAuth

**Response**: Full application with:
- `job` — Full job listing data
- `events[]` — All timeline events
- `documents[]` — Associated generated documents

---

## PATCH `/api/applications/[id]`

**Auth**: requireAuth

| Parameter | Type | Description |
|-----------|------|-------------|
| `status` | string | New status (one of 12 values) |
| `notes` | string | Application notes |
| `appliedAt` | date | Override applied date |
| `offeredSalary` | number | Salary offer amount |
| `offeredSalaryCurrency` | string | Currency code |
| `eventNotes` | string | Notes logged with status change event |

Auto-sets `appliedAt` to now if status becomes "applied" and was null. Logs status changes as timeline events.
