# Applications

Job application tracking with a 12-status pipeline and timeline event logging.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Application lifecycle: 12 statuses, timeline events, auto-creation from document generation |
| [API.md](API.md) | Application endpoints: create, list, detail (with events/documents), status updates |

## Quick Reference

- **Statuses**: interested → resume_generated → applied → phone_screen → technical_interview → onsite_interview → offer_received → offer_accepted/declined/rejected/withdrawn/ghosted
- **Auto-creation**: Applications created automatically when generating documents
- **Timeline**: All status changes logged in `application_events` table
