import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, skills, workExperience, education, certifications, languages } from "@/lib/schema";
import { parseJson } from "@/lib/json-parse";
import { monthYear, type CandidateProfile } from "@/lib/document-render";

/** Everything the user's profile says, for AI prompts and document rendering. */
export async function loadCandidateProfile(userId: number): Promise<{ profile: CandidateProfile; writingSample: string | null }> {
  const [[user], userSkills, experience, edu, certs, langs] = await Promise.all([
    db.select().from(users).where(eq(users.id, userId)).limit(1),
    db.select().from(skills).where(eq(skills.userId, userId)).orderBy(asc(skills.sortOrder)),
    db.select().from(workExperience).where(eq(workExperience.userId, userId)).orderBy(desc(workExperience.startDate)),
    db.select().from(education).where(eq(education.userId, userId)).orderBy(asc(education.sortOrder)),
    db.select().from(certifications).where(eq(certifications.userId, userId)).orderBy(desc(certifications.issueDate)),
    db.select().from(languages).where(eq(languages.userId, userId)).orderBy(asc(languages.sortOrder)),
  ]);
  return {
    writingSample: user.writingSample,
    profile: {
      name: user.name,
      email: user.profileEmail || user.email,
      phone: user.phone,
      location: user.location,
      linkedin: user.linkedinUrl,
      github: user.githubUrl,
      portfolio: user.portfolioUrl,
      currentTitle: user.currentTitle,
      yearsExperience: user.yearsExperience,
      summary: user.professionalSummary,
      skills: userSkills.map((s) => ({ name: s.name, category: s.category, proficiency: s.proficiency, years: s.yearsUsed })),
      experience: experience.map((e) => ({
        id: e.id,
        company: e.company,
        title: e.title,
        location: e.location,
        start: monthYear(e.startDate),
        end: monthYear(e.endDate) || (e.isCurrent ? "Present" : ""),
        description: e.description,
        achievements: parseJson<string[]>(e.achievements, []),
        technologies: parseJson<string[]>(e.technologies, []),
      })),
      education: edu.map((e) => ({
        institution: e.institution,
        degree: e.degree,
        fieldOfStudy: e.fieldOfStudy,
        start: monthYear(e.startDate),
        end: monthYear(e.endDate),
        description: e.description,
      })),
      certifications: certs.map((c) => ({
        name: c.name, issuingOrg: c.issuingOrg, issued: monthYear(c.issueDate), expires: monthYear(c.expiryDate),
      })),
      languages: langs.map((l) => ({ name: l.name, proficiency: l.proficiency })),
    },
  };
}
