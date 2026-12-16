# Applications Overview

How job application tracking works. Reference when modifying the application pipeline or adding new statuses.

---

## 12-Status Pipeline

| Status | Description |
|--------|-------------|
| `interested` | Initial state when user marks a job |
| `resume_generated` | Auto-set after resume generation |
| `applied` | User submitted application |
| `phone_screen` | Phone/initial screening |
| `technical_interview` | Technical round |
| `onsite_interview` | Onsite/final round |
| `offer_received` | Received an offer |
| `offer_accepted` | Accepted the offer |
| `offer_declined` | Declined the offer |
| `rejected` | Application rejected |
| `withdrawn` | User withdrew |
| `ghosted` | No response after interview |

---

## Auto-Creation

Applications are created automatically in two scenarios:
1. **"Mark as Interested"** button on job listing → creates with status `interested`
2. **Document generation** (resume/cover letter) → creates if none exists, status set to `interested`, then updated to `resume_generated` after generation

Deduplication: Only one application per user per job listing (unique constraint on `userId, jobListingId`).

---

## Timeline Events

Every status change creates a record in `application_events`:
- `eventType`: `status_change`
- `oldValue`: Previous status
- `newValue`: New status
- `notes`: Optional notes from user (via `eventNotes` field in PATCH)

The detail page shows a full timeline of all events ordered chronologically.

---

## Applied Date

When status is changed to `applied`:
- If `appliedAt` is null, auto-set to current timestamp
- User can override with a custom date
- "Applied" badge shown on job list cards with the date

---

## Salary Tracking

The `offer_received` status allows recording:
- `offeredSalary` (integer)
- `offeredSalaryCurrency` (string, e.g., "USD")
