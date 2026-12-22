import { sanitizeJobHtml } from "@/lib/sanitize";
import { db } from "@/lib/db";
import { applications, jobListings, searchConfigs, searchRuns, users } from "@/lib/schema";
import { eq, sql, and, gte, lt, notExists } from "drizzle-orm";
import { JobSearchResult, SearchParams } from "./types";
import { searchHimalayas } from "./sources/himalayas";
import { searchJSearch } from "./sources/jsearch";
import { searchWeWorkRemotely } from "./sources/weworkremotely";
import { parseJson } from "@/lib/json-parse";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { cleanDescriptionText, cleanDescriptionHtml } from "@/lib/clean-description";
import { matchesSearchPreferences } from "./location-filter";
import { shouldRejectJob } from "./hard-filters";
import { isBelowMinSalary, jobContentKey } from "./job-rules";
import { scoreUnscored } from "./scorer";
import { evaluateWithAI } from "./ai-judge";
import { SourcePausedError } from "./quota";
import { getCreditCost, deductCredits, getSearchCreditCost } from "@/lib/credits";
import { sendEmail } from "@/lib/email";

type SourceFn = (params: SearchParams) => Promise<JobSearchResult[]>;

const SOURCES: Record<string, SourceFn> = {
  himalayas: searchHimalayas,
  jsearch: searchJSearch,
  weworkremotely: searchWeWorkRemotely,
};

// Source-specific age limits (days). JSearch filters server-side via date_posted param,
// so 15 days is fine. Other sources have no server-side filtering and may return
// older-but-still-active listings.
const MAX_AGE_DAYS: Record<string, number> = {
  jsearch: 15,
  himalayas: 45,
  weworkremotely: 45,
};
const DEFAULT_MAX_AGE_DAYS = 15;

export interface SearchResult {
  totalFound: number;
  totalNew: number;
  aiApproved: number;
  aiRejected: number;
  aiPending: number;
  creditsCharged?: number;
  /** Shown to the user when a source could not be searched */
  notice?: string;
  sourceBreakdown: { source: string; found: number; new: number; status: string; error?: string }[];
}

export async function runSearch(searchConfigId: number, userId: number): Promise<SearchResult> {
  const [config] = await db
    .select()
    .from(searchConfigs)
    .where(and(eq(searchConfigs.id, searchConfigId), eq(searchConfigs.userId, userId)))
    .limit(1);

  if (!config) throw new Error("Search config not found");

  const params: SearchParams = {
    jobTitles: parseJson<string[]>(config.jobTitles, []),
    locations: parseJson<string[]>(config.locations, []),
    workTypes: parseJson<string[]>(config.workTypes, []),
    keywords: parseJson<string[]>(config.keywords, []),
    excludedKeywords: parseJson<string[]>(config.excludedKeywords, []),
    excludeClearanceJobs: config.excludeClearanceJobs,
    minSalary: config.minSalary,
    salaryCurrency: config.salaryCurrency,
  };

  let totalFound = 0;
  const newJobIds = new Set<number>();
  const sourceBreakdown: SearchResult["sourceBreakdown"] = [];

  await removeExpiredJobs();
  const knownJobs = await loadKnownJobs(userId);
  let notice: string | undefined;
  let pausedNotice: string | undefined;

  // Respect config's sources field — only run enabled sources
  const configuredSources = parseJson<Record<string, boolean>>(config.sources, {});
  const hasConfiguredSources = Object.keys(configuredSources).length > 0;
  const sourceNames = Object.keys(SOURCES).filter((name) =>
    // Himalayas replaced Remotive and inherits its on/off setting
    !hasConfiguredSources || (configuredSources[name] ?? (name === "himalayas" ? configuredSources.remotive : true)) !== false
  );

  const searchPromises = sourceNames.map(async (sourceName) => {
    const startTime = Date.now();

    const runResult = await db.insert(searchRuns).values({
      searchConfigId: config.id,
      source: sourceName,
      status: "running",
    });
    const runId = Number(runResult[0].insertId);

    try {
      const sourceFn = SOURCES[sourceName];
      const results = await sourceFn(params);
      const newIds = await insertJobs(results, config.id, userId, params, sourceName, knownJobs);
      const jobsNew = newIds.length;
      newIds.forEach((id) => newJobIds.add(id));

      const duration = Date.now() - startTime;
      await db
        .update(searchRuns)
        .set({
          status: "completed",
          jobsFound: results.length,
          jobsNew,
          durationMs: duration,
          completedAt: new Date(),
        })
        .where(eq(searchRuns.id, runId));

      sourceBreakdown.push({ source: sourceName, found: results.length, new: jobsNew, status: "completed" });
      return { found: results.length, new: jobsNew };
    } catch (err) {
      const duration = Date.now() - startTime;
      const errorMsg = err instanceof Error ? err.message : String(err);
      await db
        .update(searchRuns)
        .set({
          status: "failed",
          errorMessage: errorMsg,
          durationMs: duration,
          completedAt: new Date(),
        })
        .where(eq(searchRuns.id, runId));

      console.error(`Search source ${sourceName} failed:`, err);
      if (err instanceof SourcePausedError) {
        notice = pausedNotice = "One of our job sources reached its limit for now, so on-site and hybrid results may be missing. Please search again in a day or two.";
      } else {
        notice ??= "One of our job sources could not be reached, so some results may be missing.";
      }
      sourceBreakdown.push({ source: sourceName, found: 0, new: 0, status: "failed", error: errorMsg });
      return { found: 0, new: 0 };
    }
  });

  const results = await Promise.allSettled(searchPromises);
  for (const r of results) {
    if (r.status === "fulfilled") {
      totalFound += r.value.found;
    }
  }

  // Layer 2: Score newly added jobs with keyword scorer
  try {
    const scored = await scoreUnscored(userId);
    console.log(`Scorer: ${scored} jobs scored`);
  } catch (err) {
    console.error("Scoring error:", err);
  }

  // Layer 3: AI Judge evaluates remaining jobs
  let aiApproved = 0;
  let aiRejected = 0;
  let aiPending = 0;
  try {
    const aiResult = await evaluateWithAI(userId);
    // Only this run's jobs count (and are charged), not a backlog judged along the way
    aiApproved = aiResult.approved.filter((id) => newJobIds.has(id)).length;
    aiRejected = aiResult.rejected.filter((id) => newJobIds.has(id)).length;
    aiPending = aiResult.pending.filter((id) => newJobIds.has(id)).length;
  } catch (err) {
    console.error("AI Judge error:", err);
  }

  if (sourceBreakdown.some((s) => s.status === "completed")) {
    await db
      .update(searchConfigs)
      .set({ lastSearchedAt: new Date() })
      .where(eq(searchConfigs.id, searchConfigId));
  }

  if (sourceBreakdown.length > 0 && sourceBreakdown.every((s) => s.status === "failed")) {
    throw new SearchUnavailableError(pausedNotice || "Our job sources could not be reached. Please try again in a few minutes.");
  }

  return { totalFound, totalNew: newJobIds.size, aiApproved, aiRejected, aiPending, notice, sourceBreakdown };
}

class SearchUnavailableError extends Error {}

/** Himalayas requires expired jobs to be removed. Jobs the user is tracking stay as their record. */
async function removeExpiredJobs(): Promise<void> {
  await db.delete(jobListings).where(and(
    eq(jobListings.source, "himalayas"),
    lt(jobListings.expiresAt, new Date()),
    notExists(db.select({ one: sql`1` }).from(applications).where(eq(applications.jobListingId, jobListings.id))),
  ));
}

// ---------------------------------------------------------------------------
// In-process search registry (the app runs as a single PM2 fork process).
// - activeSearches: configs with a live search in THIS process. A config whose
//   DB status is "running" but isn't here was interrupted by a restart.
// - userQueues: searches for the same user run one at a time, because the
//   scorer and AI Judge operate on all of that user's jobs.
// ---------------------------------------------------------------------------
const activeSearches = new Map<number, number>(); // configId -> startedAt ms
const userQueues = new Map<number, Promise<void>>();

export function isSearchActive(searchConfigId: number): boolean {
  return activeSearches.has(searchConfigId);
}

/** Mark a config active; returns false if it already is. Call right after claiming the DB lock. */
export function claimSearchSlot(searchConfigId: number): boolean {
  if (activeSearches.has(searchConfigId)) return false;
  activeSearches.set(searchConfigId, Date.now());
  return true;
}

/**
 * Run a search in the background (fire-and-forget from API route).
 * Handles credit charging, result storage, and email notification.
 * Caller must have claimed the slot with claimSearchSlot().
 */
export function runSearchBackground(searchConfigId: number, userId: number, isAdmin: boolean): Promise<void> {
  return enqueueForUser(userId, () =>
    runSearchBackgroundInner(searchConfigId, userId, isAdmin).finally(() => activeSearches.delete(searchConfigId)));
}

function enqueueForUser(userId: number, task: () => Promise<void>): Promise<void> {
  const previous = userQueues.get(userId) || Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(task)
    .finally(() => {
      if (userQueues.get(userId) === next) userQueues.delete(userId);
    });
  userQueues.set(userId, next);
  return next;
}

export type RecheckState =
  | { status: "running" }
  | { status: "completed"; shown: number; hidden: number; unchecked: number }
  | { status: "failed" };
const rechecks = new Map<number, RecheckState>();

export function getRecheckState(userId: number): RecheckState | null {
  return rechecks.get(userId) ?? null;
}

/** Judge the user's recent jobs again with the current profile. Free; waits for a running search. */
export function recheckJobs(userId: number): Promise<void> {
  rechecks.set(userId, { status: "running" });
  return enqueueForUser(userId, async () => {
    try {
      const { approved, rejected, pending } = await evaluateWithAI(userId, true);
      rechecks.set(userId, { status: "completed", shown: approved.length, hidden: rejected.length, unchecked: pending.length });
    } catch (err) {
      console.error(`Re-check failed for user ${userId}:`, err);
      rechecks.set(userId, { status: "failed" });
    }
  });
}

async function runSearchBackgroundInner(searchConfigId: number, userId: number, isAdmin: boolean) {
  let finalStatus: "completed" | "failed" = "failed";
  let finalResult: string = JSON.stringify({ error: "Search failed" });
  let stored = false;
  try {
    const result = await runSearch(searchConfigId, userId);

    // Charge credits (cost depends on how many new jobs the AI approved)
    if (!isAdmin) {
      const cost = await getSearchCreditCost(result.aiApproved);
      let charged = 0;
      if (cost > 0) {
        const deduction = await deductCredits(userId, cost, `Job search (${result.aiApproved} matching jobs)`);
        if (deduction.success) {
          charged = cost;
        } else {
          // Balance dropped below the cost while the search ran (e.g. parallel
          // spending). Charge what's left instead of silently charging nothing.
          const [u] = await db.select({ credits: users.credits }).from(users).where(eq(users.id, userId)).limit(1);
          const available = Math.min(cost, Math.max(0, u?.credits ?? 0));
          if (available > 0) {
            const partial = await deductCredits(userId, available, `Job search (${result.aiApproved} matching jobs, partial charge)`);
            if (partial.success) charged = available;
          }
          console.warn(`Search credit charge short for user ${userId}: cost ${cost}, charged ${charged}`);
        }
      }
      result.creditsCharged = charged;
    }

    finalStatus = "completed";
    finalResult = JSON.stringify(result);
    await db
      .update(searchConfigs)
      .set({ searchStatus: finalStatus, searchResult: finalResult })
      .where(eq(searchConfigs.id, searchConfigId));
    stored = true;

    // Send email notification
    try {
      const [user] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, userId)).limit(1);
      if (user?.email) {
        const subject = result.aiApproved > 0
          ? `JobApply: ${result.aiApproved} new job${result.aiApproved !== 1 ? "s" : ""} matched your profile!`
          : "JobApply: Search complete — no new matches found";


        const body = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="font-size: 20px; margin: 0;">JobApply</h1>
    <p style="color: #666; font-size: 12px; margin: 4px 0 0 0;">by Tayon.ai</p>
  </div>
  <p>Your job search is complete!</p>
  <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
    ${result.aiApproved > 0
      ? `<p style="margin: 0 0 8px 0;"><strong>${result.aiApproved}</strong> new job${result.aiApproved !== 1 ? "s" : ""} added to your list</p>`
      : result.totalNew > 0
        ? `<p style="margin: 0 0 8px 0;">${result.totalNew} jobs found, but none matched your profile well enough</p>`
        : `<p style="margin: 0 0 8px 0;">No new jobs found</p>`
    }
    ${result.creditsCharged ? `<p style="margin: 0 0 8px 0;">Credits charged: ${result.creditsCharged}</p>` : ""}
  </div>
  <div style="text-align: center; margin: 24px 0;">
    <a href="https://jobapply.tayon.ai/dashboard/jobs" style="background: #18181b; color: white; padding: 10px 24px; border-radius: 6px; text-decoration: none; font-weight: 500;">View Jobs</a>
  </div>
  <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;">
  <p style="color: #999; font-size: 12px; text-align: center;">Tayon INC - support@tayon.ai</p>
</body>
</html>`;

        await sendEmail(user.email, subject, body, true);
      }
    } catch (emailErr) {
      console.error("Failed to send search complete email:", emailErr);
    }
  } catch (err) {
    console.error("Background search failed:", err);
    if (err instanceof SearchUnavailableError) finalResult = JSON.stringify({ error: err.message });
  } finally {
    // Always release the "running" lock, whatever happened above
    if (!stored) {
      try {
        await db
          .update(searchConfigs)
          .set({ searchStatus: finalStatus, searchResult: finalResult })
          .where(eq(searchConfigs.id, searchConfigId));
      } catch (err) {
        console.error("Failed to store search result:", err);
      }
    }
  }
}

/** Content keys of the user's existing listings → "source:sourceId" of the first one. */
async function loadKnownJobs(userId: number): Promise<Map<string, string>> {
  const rows = await db
    .select({
      source: jobListings.source,
      sourceId: jobListings.sourceId,
      title: jobListings.title,
      company: jobListings.company,
      workType: jobListings.workType,
      location: jobListings.location,
    })
    .from(jobListings)
    // Older listings may be a genuine re-opening of the role
    .where(and(eq(jobListings.userId, userId), gte(jobListings.discoveredAt, new Date(Date.now() - 60 * 86_400_000))));
  const known = new Map<string, string>();
  for (const r of rows) {
    const key = jobContentKey(r.title, r.company, r.workType, r.location);
    if (!known.has(key)) known.set(key, `${r.source}:${r.sourceId}`);
  }
  return known;
}

async function insertJobs(
  jobs: JobSearchResult[],
  searchConfigId: number,
  userId: number,
  params: SearchParams,
  sourceName: string,
  knownJobs: Map<string, string>,
): Promise<number[]> {
  const newIds: number[] = [];
  let filtered = 0;
  const maxAge = MAX_AGE_DAYS[sourceName] ?? DEFAULT_MAX_AGE_DAYS;
  const cutoffDate = new Date(Date.now() - maxAge * 24 * 60 * 60 * 1000);
  const maxResultsPerSource = await getCreditCost("max_results_per_source") || 100;

  for (const job of jobs) {
    // Cap results per source
    if (newIds.length >= maxResultsPerSource) break;

    // Skip listings older than the source-specific max age
    if (job.postedAt && job.postedAt < cutoffDate) continue;

    // Filter by user's location and workType preferences
    if (!matchesSearchPreferences(job.location, job.workType, job.description, params.locations, params.workTypes)) {
      filtered++;
      continue;
    }

    // Hard filter: reject clearance/citizenship jobs, empty descriptions (catches non-JSearch sources)
    const rejection = shouldRejectJob(job.title, job.description || "", params.jobTitles, params.excludeClearanceJobs);
    if (rejection.reject) {
      filtered++;
      continue;
    }

    if (isBelowMinSalary(job, params.minSalary, params.salaryCurrency)) {
      filtered++;
      continue;
    }

    // Same job already listed, under another source or a reposted ID. Claimed
    // before the await because sources insert concurrently.
    const sourceId = String(job.sourceId).slice(0, 500);
    const ownKey = `${job.source}:${sourceId}`;
    const contentKey = jobContentKey(decodeHtmlEntities(job.title), decodeHtmlEntities(job.company), job.workType, job.location);
    const knownAs = knownJobs.get(contentKey);
    if (knownAs && knownAs !== ownKey) {
      filtered++;
      continue;
    }
    knownJobs.set(contentKey, ownKey);

    try {
      const result = await db
        .insert(jobListings)
        .values({
          userId,
          source: job.source,
          sourceId,
          sourceUrl: (job.sourceUrl || "").slice(0, 2000),
          title: decodeHtmlEntities(job.title).slice(0, 500),
          company: decodeHtmlEntities(job.company).slice(0, 300),
          companyLogoUrl: job.companyLogoUrl && job.companyLogoUrl.length <= 1000 ? job.companyLogoUrl : null,
          location: job.location ? decodeHtmlEntities(job.location).slice(0, 300) : job.location,
          workType: job.workType,
          employmentType: job.employmentType,
          description: job.description ? cleanDescriptionText(decodeHtmlEntities(job.description)).slice(0, 60000) : job.description,
          descriptionHtml: job.descriptionHtml ? sanitizeJobHtml(cleanDescriptionHtml(job.descriptionHtml)).slice(0, 60000) : undefined,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          salaryCurrency: job.salaryCurrency,
          salaryPeriod: job.salaryPeriod,
          requiredSkills: job.requiredSkills,
          seniorityLevel: job.seniorityLevel,
          postedAt: job.postedAt,
          expiresAt: job.expiresAt,
          searchConfigId,
          rawData: job.rawData,
        })
        .onDuplicateKeyUpdate({
          set: {
            title: sql`VALUES(title)`,
            description: sql`VALUES(description)`,
            salaryMin: sql`VALUES(salary_min)`,
            salaryMax: sql`VALUES(salary_max)`,
            expiresAt: sql`VALUES(expires_at)`,
          },
        });

      // 1 = inserted, 2 = existing row updated, 0 = existing row unchanged.
      // Relies on FOUND_ROWS being off (src/lib/db.ts).
      if (Number(result[0].affectedRows) === 1) {
        newIds.push(Number(result[0].insertId));
      }
    } catch (err) {
      // Duplicate or other error - skip
      if (!(err instanceof Error) || !err.message.includes("Duplicate")) {
        console.error(`Insert job error:`, err);
      }
    }
  }

  if (filtered > 0) {
    console.log(`Pre-insert filters (${sourceName}): ${filtered} jobs filtered out`);
  }

  return newIds;
}
