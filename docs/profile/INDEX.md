# Profile

User profile data: personal info, skills, work experience, education, languages, and resume import.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Profile structure: personal info, skills (9 categories, 4 proficiencies), experience, education, languages (5 levels), resume PDF import flow |
| [API.md](API.md) | Profile, experience, education, skills, languages endpoints: CRUD operations, resume import, onboarding flags |

## Quick Reference

- **Profile fields**: name, email, phone, location, URLs (LinkedIn/GitHub/portfolio), summary, title, yearsExperience, workType
- **Resume import**: PDF → pdf-parse → OpenAI extraction → profile populated
- **Similarity check**: Runs after profile save, resume import, or experience creation
