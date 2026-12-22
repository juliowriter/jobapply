import { db } from "@/lib/db";
import { users, skills, jobListings, searchConfigs, applications } from "@/lib/schema";
import { eq, and, or, ne, like, sql, desc, isNull, isNotNull, notLike, notExists } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";

interface JobForReview {
  id: number;
  title: string;
  company: string;
  location: string | null;
  workType: string;
  description: string | null;
  matchScore: string | null;
  searchConfigId: number | null;
}

interface AIVerdict {
  id: number;
  relevant: boolean;
  score: number;
  reason: string;
}

interface CandidateProfile {
  name: string;
  currentTitle: string;
  yearsExperience: number;
  preferredWorkType: string;
  location: string;
  skills: string[];
  excludeClearanceJobs: boolean;
  jobTitles: string[];
}

async function getCandidateProfile(userId: number, searchConfigId?: number | null): Promise<CandidateProfile> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const userSkills = await db.select().from(skills).where(eq(skills.userId, userId));

  // When a specific search config is provided, scope job titles and clearance to that config only.
  // This prevents cross-config contamination (e.g., COO titles polluting an "Executive Assistant" search).
  if (searchConfigId) {
    const [config] = await db.select().from(searchConfigs)
      .where(and(eq(searchConfigs.id, searchConfigId), eq(searchConfigs.userId, userId)))
      .limit(1);

    const configJobTitles = config ? parseJson(config.jobTitles, []) as string[] : [];
    const excludeClearance = config?.excludeClearanceJobs ?? false;

    return {
      name: user?.name || "Candidate",
      currentTitle: user?.currentTitle || "",
      yearsExperience: user?.yearsExperience || 0,
      preferredWorkType: user?.preferredWorkType || "any",
      location: user?.location || "",
      skills: userSkills.map((s) => s.name),
      excludeClearanceJobs: excludeClearance,
      jobTitles: configJobTitles,
    };
  }

  // Fallback: merge all configs (for manually added jobs with no config)
  const configs = await db.select().from(searchConfigs).where(eq(searchConfigs.userId, userId));
  const excludeClearance = configs.some((c) => c.excludeClearanceJobs);
  const allJobTitles = configs.flatMap((c) => parseJson(c.jobTitles, []));
  const uniqueJobTitles = Array.from(new Set(allJobTitles as string[]));

  return {
    name: user?.name || "Candidate",
    currentTitle: user?.currentTitle || "",
    yearsExperience: user?.yearsExperience || 0,
    preferredWorkType: user?.preferredWorkType || "any",
    location: user?.location || "",
    skills: userSkills.map((s) => s.name),
    excludeClearanceJobs: excludeClearance,
    jobTitles: uniqueJobTitles,
  };
}

async function getDismissalReasons(userId: number): Promise<string[]> {
  const dismissed = await db
    .select({ dismissReason: jobListings.dismissReason })
    .from(jobListings)
    .where(
      and(
        eq(jobListings.userId, userId),
        eq(jobListings.isHidden, true),
        sql`${jobListings.dismissReason} IS NOT NULL AND ${jobListings.dismissReason} != ''`
      )
    )
    .orderBy(desc(jobListings.discoveredAt))
    .limit(50);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const d of dismissed) {
    const normalized = d.dismissReason!.toLowerCase().trim();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      unique.push(d.dismissReason!);
    }
  }
  return unique;
}

async function getConfigInstructions(configId: number): Promise<string | null> {
  const [config] = await db
    .select({ aiInstructions: searchConfigs.aiInstructions })
    .from(searchConfigs)
    .where(eq(searchConfigs.id, configId))
    .limit(1);
  return config?.aiInstructions || null;
}

function buildPrompt(
  profile: CandidateProfile,
  jobs: JobForReview[],
  options?: { aiInstructions?: string | null; dismissalReasons?: string[] }
): string {
  const jobsText = jobs
    .map((job) => {
      const desc = (job.description || "").substring(0, 2000);
      return `[${job.id}]. ${job.title} at ${job.company} | ${job.location || "Unknown"} | ${job.workType}\n${desc}`;
    })
    .join("\n\n---\n\n");

  // Build profile section dynamically
  const profileLines = [
    `- Name: ${profile.name}`,
  ];
  if (profile.currentTitle) {
    profileLines.push(`- Current Role: ${profile.currentTitle}${profile.yearsExperience ? `, ${profile.yearsExperience}+ years experience` : ""}`);
  } else if (profile.yearsExperience) {
    profileLines.push(`- Experience: ${profile.yearsExperience}+ years`);
  }
  if (profile.skills.length > 0) {
    profileLines.push(`- Core Skills: ${profile.skills.join(", ")}`);
  }
  if (profile.jobTitles.length > 0) {
    profileLines.push(`- Target Roles: ${profile.jobTitles.join(", ")}`);
  }
  if (profile.preferredWorkType !== "any") {
    profileLines.push(`- Preferred Work Type: ${profile.preferredWorkType}`);
  }
  if (profile.location) {
    profileLines.push(`- Location: ${profile.location}`);
  }

  // Build evaluation criteria dynamically
  let criteriaNum = 1;
  const criteria: string[] = [];
  criteria.push(`${criteriaNum++}. Is this actually a real job posting? (reject comments, questions, discussions, thank-you messages, referral offers, or any non-job content)`);
  criteria.push(`${criteriaNum++}. Does the role align with the candidate's field, expertise, and target roles?`);
  criteria.push(`${criteriaNum++}. Does the candidate's skill set have reasonable overlap? (partial overlap is fine — they can learn)`);
  criteria.push(`${criteriaNum++}. Is the experience/seniority level appropriate for the candidate?`);
  if (profile.excludeClearanceJobs) {
    criteria.push(`${criteriaNum++}. Does it require US citizenship, security clearance, or government clearance? (reject if yes)`);
  }
  criteria.push(`${criteriaNum++}. Overall, would a reasonable recruiter send this to the candidate?`);
  criteria.push(`${criteriaNum}. IMPORTANT: When in doubt, APPROVE the job. It is better for the candidate to review a borderline match than to miss a good opportunity. Only mark relevant=false for jobs that are clearly in the wrong field, wrong seniority level, or are not real job postings.`);

  // Custom AI instructions from search config
  let customSection = "";
  if (options?.aiInstructions?.trim()) {
    customSection = `\n\nADDITIONAL CANDIDATE REQUIREMENTS:\n${options.aiInstructions.trim()}\nConsider these preferences carefully when evaluating each job. They represent the candidate's specific requirements and non-negotiables.`;
  }

  // Dismissal learning context
  let dismissalSection = "";
  if (options?.dismissalReasons && options.dismissalReasons.length > 0) {
    const reasonsList = options.dismissalReasons.map((r) => `- ${r}`).join("\n");
    dismissalSection = `\n\nCANDIDATE REJECTION HISTORY (reasons they previously dismissed jobs):\n${reasonsList}\nUse this history to better understand the candidate's preferences. Jobs matching these rejection patterns should score lower or be rejected.`;
  }

  return `You are an expert recruiter evaluating job listings for a specific candidate.

CANDIDATE PROFILE:
${profileLines.join("\n")}

For each job below, evaluate:
${criteria.join("\n")}${customSection}${dismissalSection}

Return ONLY a JSON array with no other text:
[{"id": 123, "relevant": true, "score": 82, "reason": "Brief reason for decision"}]

Score meaning: 0-30 = poor fit, 31-60 = possible fit, 61-80 = good fit, 81-100 = excellent fit

JOBS TO EVALUATE:

${jobsText}`;
}

/**
 * Model output is untrusted: coerce types so e.g. id "123" still matches,
 * relevant "false" doesn't count as approved, and a missing score isn't
 * stored as "undefined".
 */
export function normalizeVerdict(raw: unknown): AIVerdict | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = Number(r.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const relevant = r.relevant === true || r.relevant === "true";
  const scoreNum = Number(r.score);
  const score = Number.isFinite(scoreNum) ? Math.min(100, Math.max(0, scoreNum)) : (relevant ? 50 : 0);
  const reason = typeof r.reason === "string" ? r.reason.slice(0, 1000) : "";
  return { id, relevant, score, reason };
}

async function callOpenAI(prompt: string): Promise<AIVerdict[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY not configured");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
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
          content: "You are a professional recruiter. Always respond with valid JSON only, no markdown or extra text.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_completion_tokens: 2000,
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "[]";

  // Parse the JSON response, handling potential markdown code blocks
  let cleaned = content.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }

  try {
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeVerdict).filter((v): v is AIVerdict => v !== null);
  } catch {
    console.error("AI Judge: Failed to parse response:", cleaned);
    return [];
  }
}

const PENDING_PREFIX = "[AI-pending]";

interface BatchResult {
  approved: number[];
  rejected: number[];
  pending: number[];
}

/** Process a batch of jobs through the AI Judge. Returns the job IDs per outcome. */
async function processBatch(
  userId: number,
  profile: CandidateProfile,
  batch: JobForReview[],
  aiInstructions: string | null,
  dismissalReasons: string[],
): Promise<BatchResult> {
  const approved: number[] = [];
  const rejected: number[] = [];

  // One retry, for the jobs still missing a verdict (API error or partial answer)
  let remaining = batch;
  for (let attempt = 0; attempt < 2 && remaining.length > 0; attempt++) {
    let verdicts: AIVerdict[];
    try {
      verdicts = await callOpenAI(buildPrompt(profile, remaining, { aiInstructions, dismissalReasons }));
    } catch (err) {
      console.error(`AI Judge batch error (attempt ${attempt + 1}):`, err);
      continue;
    }

    const judged = new Set<number>();
    for (const verdict of verdicts) {
      const job = remaining.find((j) => j.id === verdict.id);
      if (!job || judged.has(job.id)) continue;
      judged.add(job.id);

      const updates: Record<string, unknown> = {
        matchScore: String(verdict.score),
        matchReasoning: `[AI] ${verdict.reason}`,
        isHidden: false, // a job left pending by an earlier run becomes visible now
      };

      if (!verdict.relevant) {
        updates.isHidden = true;
        updates.matchReasoning = `[AI-rejected] ${verdict.reason}`;
        rejected.push(job.id);
      } else {
        approved.push(job.id);
      }

      await db
        .update(jobListings)
        .set(updates)
        .where(and(eq(jobListings.id, job.id), eq(jobListings.userId, userId)));
    }
    remaining = remaining.filter((j) => !judged.has(j.id));
  }

  // No verdict: hide until the next search retries it (fail-safe, see decisions.md)
  for (const job of remaining) {
    await db
      .update(jobListings)
      .set({ isHidden: true, matchReasoning: `${PENDING_PREFIX} No verdict yet, will retry on the next search` })
      .where(and(eq(jobListings.id, job.id), eq(jobListings.userId, userId)));
  }

  return { approved, rejected, pending: remaining.map((j) => j.id) };
}

/**
 * Evaluate jobs using AI (OpenAI gpt-6-luna).
 * Groups jobs by searchConfigId to apply per-config AI instructions.
 * Includes user's dismissal reasons for learning from feedback.
 * Never touches jobs the user added or already has an application for.
 */
export async function evaluateWithAI(userId: number): Promise<BatchResult> {

  const dismissalReasons = await getDismissalReasons(userId);

  // Get jobs that have been scored but not yet AI-evaluated
  const jobsToReview = await db
    .select({
      id: jobListings.id,
      title: jobListings.title,
      company: jobListings.company,
      location: jobListings.location,
      workType: jobListings.workType,
      description: jobListings.description,
      matchScore: jobListings.matchScore,
      matchReasoning: jobListings.matchReasoning,
      isHidden: jobListings.isHidden,
      searchConfigId: jobListings.searchConfigId,
    })
    .from(jobListings)
    .where(
      and(
        eq(jobListings.userId, userId),
        ne(jobListings.source, "manual"),
        notExists(
          db.select({ one: sql`1` }).from(applications).where(eq(applications.jobListingId, jobListings.id))
        ),
        // Visible unjudged jobs, plus hidden ones an earlier run left pending
        or(
          eq(jobListings.isHidden, false),
          and(like(jobListings.matchReasoning, `${PENDING_PREFIX}%`), isNull(jobListings.dismissReason)),
        ),
        // Filter BEFORE the limit: otherwise a user with 200+ already-judged
        // visible jobs would never get new jobs evaluated
        isNotNull(jobListings.matchScore),
        isNotNull(jobListings.matchReasoning),
        notLike(jobListings.matchReasoning, "[AI] %"),
        notLike(jobListings.matchReasoning, "[AI-rejected]%"),
        notLike(jobListings.matchReasoning, "[Auto-hidden%"),
      )
    )
    .orderBy(desc(jobListings.discoveredAt))
    .limit(200);

  const needsReview = jobsToReview;

  if (needsReview.length === 0) {
    console.log("AI Judge: No jobs need review");
    return { approved: [], rejected: [], pending: [] };
  }

  console.log(`AI Judge: Evaluating ${needsReview.length} jobs...`);

  // Group jobs by searchConfigId
  const groups = new Map<number | null, JobForReview[]>();
  for (const job of needsReview) {
    const key = job.searchConfigId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(job);
  }

  // Load AI instructions and per-config profiles for each unique config
  const configInstructions = new Map<number | null, string | null>();
  const configProfiles = new Map<number | null, CandidateProfile>();
  for (const configId of Array.from(groups.keys())) {
    if (configId) {
      configInstructions.set(configId, await getConfigInstructions(configId));
      configProfiles.set(configId, await getCandidateProfile(userId, configId));
    } else {
      configInstructions.set(null, null);
      configProfiles.set(null, await getCandidateProfile(userId));
    }
  }

  const total: BatchResult = { approved: [], rejected: [], pending: [] };

  // Process each config group with its own scoped profile
  const BATCH_SIZE = 5;
  for (const [configId, groupJobs] of Array.from(groups.entries())) {
    const aiInstructions = configInstructions.get(configId) || null;
    const profile = configProfiles.get(configId)!;

    for (let i = 0; i < groupJobs.length; i += BATCH_SIZE) {
      const batch = groupJobs.slice(i, i + BATCH_SIZE);
      const result = await processBatch(userId, profile, batch, aiInstructions, dismissalReasons);
      total.approved.push(...result.approved);
      total.rejected.push(...result.rejected);
      total.pending.push(...result.pending);

      // Small delay between API calls
      if (i + BATCH_SIZE < groupJobs.length) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }

  console.log(`AI Judge: ${total.approved.length} approved, ${total.rejected.length} rejected, ${total.pending.length} pending`);
  return total;
}
