import { db } from "@/lib/db";
import { users, skills, workExperience, education, languages } from "@/lib/schema";
import { eq } from "drizzle-orm";

export interface ExtractedProfile {
  personal: {
    name: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    linkedinUrl: string | null;
    githubUrl: string | null;
    portfolioUrl: string | null;
    currentTitle: string | null;
    yearsExperience: number | null;
    professionalSummary: string | null;
  };
  skills: Array<{
    name: string;
    category: string;
    proficiency: string;
    yearsUsed: number | null;
  }>;
  experience: Array<{
    company: string;
    title: string;
    location: string | null;
    startDate: string;
    endDate: string | null;
    isCurrent: boolean;
    description: string | null;
    achievements: string[];
    technologies: string[];
  }>;
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy: string | null;
    description: string | null;
  }>;
  languages: Array<{
    name: string;
    proficiency: string;
  }>;
}

const VALID_CATEGORIES = ["language", "framework", "database", "devops", "cloud", "methodology", "tool", "soft_skill", "other"];
const VALID_PROFICIENCIES = ["beginner", "intermediate", "advanced", "expert"];
const VALID_LANGUAGE_PROFICIENCIES = ["native", "fluent", "advanced", "regular", "basic"];

function buildExtractionPrompt(resumeText: string): string {
  return `Extract all structured information from this resume text and return a single JSON object.

IMPORTANT RULES:
- Return ONLY valid JSON, no other text
- For dates, use format "YYYY-MM-DD". If only month and year (e.g. "Jan 2020"), use "2020-01-01". If only year, use "2020-01-01".
- If a position has no end date or says "Present"/"Current", set endDate to null and isCurrent to true
- For skill categories, use EXACTLY one of: "language", "framework", "database", "devops", "cloud", "methodology", "tool", "soft_skill", "other"
- For skill proficiency, infer from context: 5+ years or prominently listed = "expert", 3-5 years = "advanced", 1-3 years = "intermediate", else "beginner". Default to "advanced" if unclear.
- For yearsExperience, calculate from earliest work experience to now, or use any stated number
- Extract achievements as individual bullet points (one string per achievement)
- Extract technologies mentioned within each job into that job's technologies array
- For skills, extract programming languages, frameworks, tools, certifications, and methodologies. Do NOT include human/spoken languages here (those go in the "languages" section below).
- For the "languages" section, extract human/spoken languages (e.g. English, Spanish, Portuguese, French, Mandarin) with one of EXACTLY these levels: "native", "fluent", "advanced", "regular", "basic". Map common phrasings: "Native"/"Mother tongue" -> "native"; "Fluent"/"Proficient" -> "fluent"; "Advanced" -> "advanced"; "Intermediate"/"Conversational" -> "regular"; "Basic"/"Beginner"/"Elementary" -> "basic". Default to "fluent" if unclear. If the resume mentions no human languages, return an empty array.
- professionalSummary should be the summary/objective section if present, otherwise null
- Do NOT invent data not present in the resume

REQUIRED JSON STRUCTURE:
{
  "personal": {
    "name": "string or null",
    "email": "string or null",
    "phone": "string or null",
    "location": "string or null - city, state format preferred",
    "linkedinUrl": "string or null - full URL",
    "githubUrl": "string or null - full URL",
    "portfolioUrl": "string or null - full URL",
    "currentTitle": "string or null - most recent job title",
    "yearsExperience": "number or null",
    "professionalSummary": "string or null"
  },
  "skills": [
    {"name": "string", "category": "language|framework|database|devops|cloud|methodology|tool|soft_skill|other", "proficiency": "beginner|intermediate|advanced|expert", "yearsUsed": "number or null"}
  ],
  "experience": [
    {"company": "string", "title": "string", "location": "string or null", "startDate": "YYYY-MM-DD", "endDate": "YYYY-MM-DD or null", "isCurrent": "boolean", "description": "string or null", "achievements": ["string"], "technologies": ["string"]}
  ],
  "education": [
    {"institution": "string", "degree": "string", "fieldOfStudy": "string or null", "description": "string or null - honors, GPA, relevant coursework"}
  ],
  "languages": [
    {"name": "string - human/spoken language e.g. English", "proficiency": "native|fluent|advanced|regular|basic"}
  ]
}

RESUME TEXT:
${resumeText}`;
}

export function validateExtracted(data: Record<string, unknown>): ExtractedProfile {
  const personal = (data.personal || {}) as Record<string, unknown>;
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  const result: ExtractedProfile = {
    personal: {
      name: typeof personal.name === "string" ? personal.name.substring(0, 100) : null,
      email: typeof personal.email === "string" ? personal.email.substring(0, 255) : null,
      phone: typeof personal.phone === "string" ? personal.phone.substring(0, 30) : null,
      location: typeof personal.location === "string" ? personal.location.substring(0, 200) : null,
      linkedinUrl: typeof personal.linkedinUrl === "string" ? personal.linkedinUrl.substring(0, 500) : null,
      githubUrl: typeof personal.githubUrl === "string" ? personal.githubUrl.substring(0, 500) : null,
      portfolioUrl: typeof personal.portfolioUrl === "string" ? personal.portfolioUrl.substring(0, 500) : null,
      currentTitle: typeof personal.currentTitle === "string" ? personal.currentTitle.substring(0, 200) : null,
      yearsExperience: typeof personal.yearsExperience === "number" ? Math.round(personal.yearsExperience) : null,
      professionalSummary: typeof personal.professionalSummary === "string" ? personal.professionalSummary : null,
    },
    skills: [],
    experience: [],
    education: [],
    languages: [],
  };

  if (Array.isArray(data.skills)) {
    for (const s of data.skills) {
      if (typeof s?.name !== "string" || !s.name) continue;
      result.skills.push({
        name: s.name.substring(0, 100),
        category: VALID_CATEGORIES.includes(s.category) ? s.category : "other",
        proficiency: VALID_PROFICIENCIES.includes(s.proficiency) ? s.proficiency : "advanced",
        yearsUsed: typeof s.yearsUsed === "number" ? Math.round(s.yearsUsed) : null,
      });
    }
  }

  if (Array.isArray(data.experience)) {
    for (const e of data.experience) {
      if (typeof e?.company !== "string" || typeof e?.title !== "string") continue;
      if (typeof e?.startDate !== "string" || !dateRegex.test(e.startDate)) continue;
      result.experience.push({
        company: e.company.substring(0, 200),
        title: e.title.substring(0, 200),
        location: typeof e.location === "string" ? e.location.substring(0, 200) : null,
        startDate: e.startDate,
        endDate: typeof e.endDate === "string" && dateRegex.test(e.endDate) ? e.endDate : null,
        isCurrent: Boolean(e.isCurrent),
        description: typeof e.description === "string" ? e.description : null,
        achievements: Array.isArray(e.achievements)
          ? e.achievements.filter((a: unknown): a is string => typeof a === "string")
          : [],
        technologies: Array.isArray(e.technologies)
          ? e.technologies.filter((t: unknown): t is string => typeof t === "string")
          : [],
      });
    }
  }

  if (Array.isArray(data.education)) {
    for (const ed of data.education) {
      if (typeof ed?.institution !== "string" || typeof ed?.degree !== "string") continue;
      result.education.push({
        institution: ed.institution.substring(0, 200),
        degree: ed.degree.substring(0, 200),
        fieldOfStudy: typeof ed.fieldOfStudy === "string" ? ed.fieldOfStudy.substring(0, 200) : null,
        description: typeof ed.description === "string" ? ed.description : null,
      });
    }
  }

  if (Array.isArray(data.languages)) {
    for (const l of data.languages) {
      if (typeof l?.name !== "string" || !l.name.trim()) continue;
      result.languages.push({
        name: l.name.trim().substring(0, 100),
        proficiency: VALID_LANGUAGE_PROFICIENCIES.includes(l.proficiency) ? l.proficiency : "fluent",
      });
    }
  }

  return result;
}

export async function extractProfileFromText(resumeText: string): Promise<ExtractedProfile> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY not configured");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(90_000),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-6-luna",
      reasoning_effort: "none",
      messages: [
        {
          role: "system",
          content: "You are a resume parser. Extract structured data from resume text and return valid JSON only. No markdown, no extra text.",
        },
        { role: "user", content: buildExtractionPrompt(resumeText) },
      ],
      temperature: 0.1,
      max_completion_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "{}";

  let cleaned = content.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }

  try {
    const parsed = JSON.parse(cleaned);
    return validateExtracted(parsed);
  } catch {
    console.error("Resume import: Failed to parse AI response:", cleaned.substring(0, 500));
    throw new Error("Failed to parse resume data. Please try again.");
  }
}

export async function saveExtractedData(
  userId: number,
  data: ExtractedProfile
): Promise<{
  profileUpdated: boolean;
  skillsAdded: number;
  skillsSkipped: number;
  experienceAdded: number;
  educationAdded: number;
  languagesAdded: number;
  languagesSkipped: number;
}> {
  let profileUpdated = false;
  let skillsAdded = 0;
  let skillsSkipped = 0;
  let experienceAdded = 0;
  let educationAdded = 0;
  let languagesAdded = 0;
  let languagesSkipped = 0;

  // 1. Update profile (only non-null fields, do NOT overwrite email)
  const profileUpdate: Record<string, unknown> = {};
  const p = data.personal;
  if (p.name) profileUpdate.name = p.name;
  if (p.phone) profileUpdate.phone = p.phone;
  if (p.location) profileUpdate.location = p.location;
  if (p.linkedinUrl) profileUpdate.linkedinUrl = p.linkedinUrl;
  if (p.githubUrl) profileUpdate.githubUrl = p.githubUrl;
  if (p.portfolioUrl) profileUpdate.portfolioUrl = p.portfolioUrl;
  if (p.currentTitle) profileUpdate.currentTitle = p.currentTitle;
  if (p.yearsExperience !== null) profileUpdate.yearsExperience = p.yearsExperience;
  if (p.professionalSummary) profileUpdate.professionalSummary = p.professionalSummary;

  if (Object.keys(profileUpdate).length > 0) {
    await db.update(users).set(profileUpdate).where(eq(users.id, userId));
    profileUpdated = true;
  }

  // 2. Add skills (skip duplicates by name, case-insensitive)
  if (data.skills.length > 0) {
    const existingSkills = await db
      .select({ name: skills.name })
      .from(skills)
      .where(eq(skills.userId, userId));
    const existingNames = new Set(existingSkills.map((s) => s.name.toLowerCase()));

    for (const skill of data.skills) {
      if (existingNames.has(skill.name.toLowerCase())) {
        skillsSkipped++;
        continue;
      }
      await db.insert(skills).values({
        userId,
        name: skill.name,
        category: skill.category as "language" | "framework" | "database" | "devops" | "cloud" | "methodology" | "tool" | "soft_skill" | "other",
        proficiency: skill.proficiency as "beginner" | "intermediate" | "advanced" | "expert",
        yearsUsed: skill.yearsUsed,
        isPrimary: false,
      });
      existingNames.add(skill.name.toLowerCase());
      skillsAdded++;
    }
  }

  // 3. Add work experience entries (skip ones already on the profile, so
  //    re-importing a resume doesn't duplicate history)
  const norm = (v: string | null | undefined) => (v || "").trim().toLowerCase();
  const monthKey = (d: Date | string | null | undefined) => {
    if (!d) return "";
    const date = new Date(d);
    return isNaN(date.getTime()) ? "" : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
  };
  const existingExp = await db
    .select({ company: workExperience.company, title: workExperience.title, startDate: workExperience.startDate })
    .from(workExperience)
    .where(eq(workExperience.userId, userId));
  const expKeys = new Set(existingExp.map((e) => `${norm(e.company)}|${norm(e.title)}|${monthKey(e.startDate)}`));

  for (const exp of data.experience) {
    const startDate = new Date(exp.startDate);
    if (isNaN(startDate.getTime())) continue; // unusable entry; would fail the insert
    const endDate = exp.isCurrent || !exp.endDate ? null : new Date(exp.endDate);
    const key = `${norm(exp.company)}|${norm(exp.title)}|${monthKey(startDate)}`;
    if (expKeys.has(key)) continue;
    expKeys.add(key);

    await db.insert(workExperience).values({
      userId,
      company: exp.company,
      title: exp.title,
      location: exp.location,
      startDate,
      endDate: endDate && !isNaN(endDate.getTime()) ? endDate : null,
      isCurrent: exp.isCurrent,
      description: exp.description,
      achievements: exp.achievements,
      technologies: exp.technologies,
    });
    experienceAdded++;
  }

  // 4. Add education entries (skip duplicates by institution + degree)
  const existingEdu = await db
    .select({ institution: education.institution, degree: education.degree })
    .from(education)
    .where(eq(education.userId, userId));
  const eduKeys = new Set(existingEdu.map((e) => `${norm(e.institution)}|${norm(e.degree)}`));

  for (const edu of data.education) {
    const key = `${norm(edu.institution)}|${norm(edu.degree)}`;
    if (eduKeys.has(key)) continue;
    eduKeys.add(key);

    await db.insert(education).values({
      userId,
      institution: edu.institution,
      degree: edu.degree,
      fieldOfStudy: edu.fieldOfStudy,
      description: edu.description,
    });
    educationAdded++;
  }

  // 5. Add languages (skip duplicates by name, case-insensitive)
  if (data.languages.length > 0) {
    const existing = await db
      .select({ name: languages.name })
      .from(languages)
      .where(eq(languages.userId, userId));
    const existingNames = new Set(existing.map((l) => l.name.toLowerCase()));

    for (const lang of data.languages) {
      if (existingNames.has(lang.name.toLowerCase())) {
        languagesSkipped++;
        continue;
      }
      await db.insert(languages).values({
        userId,
        name: lang.name,
        proficiency: lang.proficiency as "native" | "fluent" | "advanced" | "regular" | "basic",
      });
      existingNames.add(lang.name.toLowerCase());
      languagesAdded++;
    }
  }

  return { profileUpdated, skillsAdded, skillsSkipped, experienceAdded, educationAdded, languagesAdded, languagesSkipped };
}
