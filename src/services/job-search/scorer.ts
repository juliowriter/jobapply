import { db } from "@/lib/db";
import { users, skills, jobListings } from "@/lib/schema";
import { eq, and, isNull } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";

interface UserProfile {
  currentTitle: string | null;
  yearsExperience: number | null;
  preferredWorkType: string | null;
  location: string | null;
  skillNames: string[];
}

// Loaded fresh for every scoring run (two small queries) so profile and
// skill edits take effect on the next search without a restart.
async function getProfile(userId: number): Promise<UserProfile> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const userSkills = await db.select().from(skills).where(eq(skills.userId, userId));

  const profile: UserProfile = {
    currentTitle: user?.currentTitle || null,
    yearsExperience: user?.yearsExperience || null,
    preferredWorkType: user?.preferredWorkType || null,
    location: user?.location || null,
    skillNames: userSkills.map((s) => s.name.toLowerCase()),
  };

  return profile;
}

/**
 * Score a job against the user profile (0-100).
 * Weights: skills 40%, seniority 25%, work type 15%, keywords 10%, recency 10%
 */
export function scoreJob(
  profile: UserProfile,
  job: {
    title: string;
    description: string | null;
    workType: string;
    requiredSkills: string[];
    seniorityLevel: string | null;
    location: string | null;
  }
): { score: number; reasoning: string } {
  const reasons: string[] = [];
  let score = 0;

  const descLower = (job.description || "").toLowerCase();
  const titleLower = (job.title || "").toLowerCase();
  const fullText = `${titleLower} ${descLower}`;

  // --- Skills match (40 points) ---
  const jobSkillsRaw = [
    ...(job.requiredSkills || []).map((s) => s.toLowerCase()),
    ...extractSkillsFromText(fullText, profile.skillNames),
  ];
  const jobSkills = Array.from(new Set(jobSkillsRaw));

  if (jobSkills.length > 0) {
    const matched = profile.skillNames.filter((s) =>
      jobSkills.some((js) => js.includes(s) || s.includes(js))
    );
    const ratio = Math.min(matched.length / Math.max(jobSkills.length, 1), 1);
    const skillScore = Math.round(ratio * 40);
    score += skillScore;
    if (matched.length > 0) {
      reasons.push(`${matched.length}/${jobSkills.length} skills matched`);
    }
  } else {
    score += 20; // No skills listed, give benefit of doubt
  }

  // --- Seniority match (25 points) ---
  // Score seniority relative to user's experience level
  const yoe = profile.yearsExperience || 0;
  const seniorityScores = getSeniorityScores(yoe);

  let seniorityScore = 12; // default for unknown
  for (const [keyword, points] of Object.entries(seniorityScores)) {
    if (titleLower.includes(keyword) || (job.seniorityLevel || "").toLowerCase().includes(keyword)) {
      seniorityScore = points;
      break;
    }
  }
  score += seniorityScore;
  if (seniorityScore >= 20) reasons.push("Seniority level matches");
  else if (seniorityScore <= 10) reasons.push("Seniority level may not match experience");

  // --- Work type (15 points) ---
  if (profile.preferredWorkType && profile.preferredWorkType !== "any") {
    if (job.workType === profile.preferredWorkType) {
      score += 15;
      reasons.push("Work type matches preference");
    } else if (job.workType === "unknown") {
      score += 8;
    } else {
      score += 3;
      reasons.push(`Work type: ${job.workType} (prefer ${profile.preferredWorkType})`);
    }
  } else {
    score += 10;
  }

  // --- Keyword relevance (10 points) ---
  // Use user's own skills as relevant keywords instead of hardcoded list
  const keywordMatches = profile.skillNames.filter((s) => fullText.includes(s));
  const keywordScore = Math.min(Math.round((keywordMatches.length / Math.max(profile.skillNames.length / 3, 3)) * 10), 10);
  score += keywordScore;
  if (keywordMatches.length > 0) reasons.push(`${keywordMatches.length} skill keywords found`);

  // --- Recency bonus (10 points) ---
  // This is applied at insertion time, all jobs are recent so give full points
  score += 10;

  return {
    score: Math.min(Math.max(score, 0), 100),
    reasoning: reasons.join("; ") || "Basic match",
  };
}

/**
 * Find user's skills mentioned in job text.
 * Uses the user's actual skill list instead of a hardcoded list.
 */
function extractSkillsFromText(text: string, userSkills: string[]): string[] {
  return userSkills.filter((s) => text.includes(s));
}

/**
 * Get seniority scoring weights based on user's years of experience.
 * Scores are highest for levels matching the user's experience.
 */
function getSeniorityScores(yearsExperience: number): Record<string, number> {
  if (yearsExperience <= 2) {
    // Entry-level: intern/junior are best fit
    return {
      intern: 25, entry: 23, junior: 22, mid: 18, senior: 10,
      "sr.": 10, lead: 8, staff: 5, principal: 5, architect: 5, manager: 12,
    };
  } else if (yearsExperience <= 6) {
    // Mid-level: mid/junior are best, senior is a stretch
    return {
      intern: 5, entry: 8, junior: 18, mid: 25, senior: 20,
      "sr.": 20, lead: 15, staff: 10, principal: 8, architect: 10, manager: 15,
    };
  } else if (yearsExperience <= 12) {
    // Senior-level: senior/lead are best
    return {
      intern: 2, entry: 3, junior: 5, mid: 12, senior: 25,
      "sr.": 25, lead: 22, staff: 20, principal: 18, architect: 22, manager: 18,
    };
  } else {
    // Staff+: staff/principal/architect are best
    return {
      intern: 2, entry: 3, junior: 3, mid: 8, senior: 18,
      "sr.": 18, lead: 22, staff: 25, principal: 25, architect: 25, manager: 20,
    };
  }
}

/**
 * Score all unscored jobs in the database.
 */
export async function scoreUnscored(userId: number): Promise<number> {
  const profile = await getProfile(userId);

  const unscored = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.userId, userId), isNull(jobListings.matchScore)))
    .limit(500);

  let scored = 0;
  for (const job of unscored) {
    // One malformed row must not abort scoring for the whole batch
    const parsedSkills = parseJson<unknown>(job.requiredSkills, []);
    const requiredSkills: string[] = Array.isArray(parsedSkills)
      ? parsedSkills.filter((x): x is string => typeof x === "string")
      : [];

    const { score, reasoning } = scoreJob(profile, {
      title: job.title,
      description: job.description,
      workType: job.workType,
      requiredSkills,
      seniorityLevel: job.seniorityLevel,
      location: job.location,
    });

    // Auto-hide jobs scoring below 20 (clearly irrelevant)
    const updates: Record<string, unknown> = {
      matchScore: String(score),
      matchReasoning: reasoning,
    };
    if (score < 20) {
      updates.isHidden = true;
      updates.matchReasoning = `[Auto-hidden: score ${score}] ${reasoning}`;
    }

    await db
      .update(jobListings)
      .set(updates)
      .where(eq(jobListings.id, job.id));

    scored++;
  }

  return scored;
}
