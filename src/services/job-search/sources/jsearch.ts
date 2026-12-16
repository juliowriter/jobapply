import { JobSearchResult, SearchParams } from "../types";
import { shouldRejectJob } from "../hard-filters";
import { hasExcluded } from "../keyword-match";
import { fetchPageContent, cleanLinkedInContent } from "@/lib/fetch-page";

const BASE_URL = "https://jsearch.p.rapidapi.com/search";

// Publishers to exclude via API parameter
const EXCLUDED_PUBLISHERS = [
  "Talent.com", "BeBee", "Jooble", "Ladders", "Adzuna", "Lensa",
  "Learn4Good", "Trabajo.org", "Jobrapido.com", "Snagajob", "Recruit.net",
  "Jobilize", "Salary.com", "Jobgether", "PostJobFree", "Tarta.ai", "JobLeads",
].join(",");

// Preferred publishers for apply links (used in getBestApplyLink)
const PREFERRED_PUBLISHERS = [
  "indeed", "glassdoor", "ziprecruiter", "linkedin", "monster",
];

// Seniority prefixes to strip when deduplicating search terms
const SENIORITY_PREFIXES = new Set([
  "senior", "junior", "lead", "staff", "principal", "sr", "jr", "chief",
  "head", "associate", "entry", "level", "mid",
]);

/**
 * Deduplicate and optimize job titles to reduce redundant API calls.
 * "Senior Software Engineer" and "Staff Software Engineer" both become "Software Engineer".
 * Caps at 10 unique terms.
 */
function deduplicateSearchTerms(jobTitles: string[]): string[] {
  if (jobTitles.length <= 5) return jobTitles;

  const coreGroups = new Map<string, string[]>();

  for (const title of jobTitles) {
    // Extract core title by removing seniority prefixes
    const words = title.split(/\s+/).filter((w) => !SENIORITY_PREFIXES.has(w.toLowerCase()));
    const core = words.join(" ").toLowerCase().trim();
    if (!core) continue;

    if (!coreGroups.has(core)) coreGroups.set(core, []);
    coreGroups.get(core)!.push(title);
  }

  // Use shortest title per group (most generic = broadest results)
  const optimized: string[] = [];
  for (const [, titles] of Array.from(coreGroups.entries())) {
    titles.sort((a, b) => a.length - b.length);
    optimized.push(titles[0]);
  }

  return optimized.slice(0, 15);
}

/**
 * Choose date_posted based on how recently the last search was run.
 * Repeat searches use narrower windows to find only truly new jobs faster.
 */
function getDatePosted(lastSearchedAt?: Date): string {
  if (!lastSearchedAt) return "month"; // first search: wide net

  const daysSince = (Date.now() - lastSearchedAt.getTime()) / (1000 * 60 * 60 * 24);
  if (daysSince <= 3) return "3days";
  if (daysSince <= 7) return "week";
  return "month";
}

export async function searchJSearch(params: SearchParams): Promise<JobSearchResult[]> {
  const apiKey = process.env.JSEARCH_API_KEY;
  if (!apiKey) {
    console.warn("JSearch: No API key configured");
    return [];
  }

  const optimizedTitles = deduplicateSearchTerms(params.jobTitles);
  const wantsOnlyRemote = params.workTypes.length > 0
    && params.workTypes.every((w) => w.toLowerCase() === "remote");

  // Build location list for queries
  const physicalLocations = params.locations.filter((l) => l.toLowerCase() !== "remote");
  const wantsRemote = params.workTypes.some((w) => w.toLowerCase() === "remote")
    || params.locations.some((l) => l.toLowerCase() === "remote");

  // Always include a no-location query when user wants remote (national coverage)
  const searchLocations: string[] = [];
  if (wantsRemote || physicalLocations.length === 0) {
    searchLocations.push(""); // no-location query for remote/national results
  }
  for (const loc of physicalLocations) {
    searchLocations.push(loc);
  }

  const datePosted = getDatePosted(params.lastSearchedAt);
  const firstPass = await runJSearchPass(apiKey, optimizedTitles, searchLocations, datePosted, wantsOnlyRemote, params);

  // If a narrow window returns nothing, widen once before giving up. Keeps repeat searches
  // from silently emptying the JSearch pool when nothing posted in the last 3 days survives filters.
  if (firstPass.length === 0 && datePosted === "3days") {
    console.log("JSearch: 0 results in 3days window, widening to week");
    return await runJSearchPass(apiKey, optimizedTitles, searchLocations, "week", wantsOnlyRemote, params);
  }

  return firstPass;
}

async function runJSearchPass(
  apiKey: string,
  optimizedTitles: string[],
  searchLocations: string[],
  datePosted: string,
  wantsOnlyRemote: boolean,
  params: SearchParams,
): Promise<JobSearchResult[]> {
  const results: JobSearchResult[] = [];
  const seen = new Set<string>();

  console.log(`JSearch: ${optimizedTitles.length} titles (from ${params.jobTitles.length}), date_posted=${datePosted}, ${searchLocations.length} locations`);

  let consecutiveRateLimits = 0;
  outer:
  for (const title of optimizedTitles) {
    for (const location of searchLocations) {
      // Quota exhausted / sustained throttling: stop instead of burning time
      if (consecutiveRateLimits >= 3) {
        console.error("JSearch: rate limited repeatedly, stopping this run early");
        break outer;
      }
      try {
        const query = location ? `${title} in ${location}` : title;
        const url = new URL(BASE_URL);
        url.searchParams.set("query", query);
        url.searchParams.set("page", "1");
        url.searchParams.set("num_pages", "5");
        url.searchParams.set("date_posted", datePosted);
        url.searchParams.set("country", "us");
        url.searchParams.set("exclude_job_publishers", EXCLUDED_PUBLISHERS);

        if (wantsOnlyRemote) {
          url.searchParams.set("remote_jobs_only", "true");
        }

        const res = await fetchWithBackoff(url.toString(), {
          "x-rapidapi-host": "jsearch.p.rapidapi.com",
          "x-rapidapi-key": apiKey,
        });

        if (res.status === 429) {
          consecutiveRateLimits++;
          console.error(`JSearch error: 429 Too Many Requests (after retries)`);
          continue;
        }
        consecutiveRateLimits = 0;
        if (!res.ok) {
          console.error(`JSearch error: ${res.status} ${res.statusText}`);
          continue;
        }

        const data = await res.json();
        const jobs = data.data || [];

        for (const job of jobs) {
          // Dedup across different search terms
          const jobId = job.job_id || "";
          if (seen.has(jobId)) continue;
          seen.add(jobId);

          // Skip expired listings
          if (job.job_is_expired === true) continue;
          if (job.job_offer_expiration_datetime_utc) {
            const expiresAt = new Date(job.job_offer_expiration_datetime_utc);
            if (!isNaN(expiresAt.getTime()) && expiresAt < new Date()) continue;
          }

          const description = await buildDescription(job);
          // Excluded keywords use word-boundary match (see keyword-match.ts) so substrings like
          // ".net" inside polyglot stack lists don't kill otherwise-relevant SE postings.
          if (hasExcluded(`${job.job_title || ""} ${description}`, params.excludedKeywords)) continue;

          // Hard filter: reject clearance, wrong field, non-tech roles
          const rejection = shouldRejectJob(job.job_title || "", description, params.jobTitles, params.excludeClearanceJobs);
          if (rejection.reject) continue;

          // Prefer apply link from a trusted publisher in apply_options
          const applyUrl = getBestApplyLink(job);

          results.push({
            source: "jsearch",
            sourceId: job.job_id || `jsearch-${Date.now()}-${Math.random()}`,
            sourceUrl: applyUrl,
            title: job.job_title || "",
            company: job.employer_name || "",
            companyLogoUrl: job.employer_logo || undefined,
            location: job.job_city
              ? `${job.job_city}, ${job.job_state || ""} ${job.job_country || ""}`.trim()
              : job.job_country || undefined,
            workType: job.job_is_remote ? "remote" : "onsite",
            employmentType: mapEmploymentType(job.job_employment_type),
            description,
            salaryMin: job.job_min_salary ? Math.round(job.job_min_salary) : undefined,
            salaryMax: job.job_max_salary ? Math.round(job.job_max_salary) : undefined,
            salaryCurrency: job.job_salary_currency || undefined,
            salaryPeriod: mapSalaryPeriod(job.job_salary_period),
            requiredSkills: extractSkills(job),
            seniorityLevel: extractSeniority(job.job_title || ""),
            postedAt: job.job_posted_at_datetime_utc ? new Date(job.job_posted_at_datetime_utc) : undefined,
            rawData: job,
          });
        }

        // Rate limit: 1 second between requests
        await sleep(1000);
      } catch (err) {
        console.error(`JSearch error for "${title}" in "${location}":`, err);
      }
    }
  }

  return results;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** GET with retry on 429/5xx: honors Retry-After, else exponential backoff (2s, 4s, 8s). */
async function fetchWithBackoff(url: string, headers: Record<string, string>, maxRetries = 3): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= maxRetries) return res;
    const retryAfter = Number(res.headers.get("retry-after"));
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 30000)
      : 2000 * 2 ** attempt;
    await res.body?.cancel().catch(() => {});
    await sleep(waitMs);
  }
}

/**
 * Find the best apply link from the job's apply_options array,
 * preferring trusted publishers over the default link.
 */
function getBestApplyLink(job: Record<string, unknown>): string {
  const defaultLink = (job.job_apply_link || job.job_google_link || "") as string;
  const applyOptions = job.apply_options as Array<{ publisher?: string; apply_link?: string }> | undefined;

  if (!applyOptions || !Array.isArray(applyOptions)) return defaultLink;

  // Prefer a direct link from a well-known publisher
  for (const option of applyOptions) {
    if (option.publisher && option.apply_link) {
      const pub = option.publisher.toLowerCase().trim();
      if (PREFERRED_PUBLISHERS.some((p) => pub === p)) {
        return option.apply_link;
      }
    }
  }

  return defaultLink;
}

function mapEmploymentType(type: string): JobSearchResult["employmentType"] {
  if (!type) return "unknown";
  const t = type.toUpperCase();
  if (t === "FULLTIME" || t === "FULL_TIME") return "full_time";
  if (t === "PARTTIME" || t === "PART_TIME") return "part_time";
  if (t === "CONTRACTOR" || t === "CONTRACT") return "contract";
  if (t === "INTERN") return "internship";
  return "unknown";
}

function mapSalaryPeriod(period: string): JobSearchResult["salaryPeriod"] {
  if (!period) return undefined;
  const p = period.toUpperCase();
  if (p === "YEAR" || p === "YEARLY" || p === "ANNUAL") return "yearly";
  if (p === "MONTH" || p === "MONTHLY") return "monthly";
  if (p === "HOUR" || p === "HOURLY") return "hourly";
  return "yearly";
}

/**
 * Remove trailing LinkedIn JSON metadata that leaks into JSearch descriptions.
 * e.g. },"hasVirtualLocation":true,"postingLocations":[...
 */
function cleanDescription(desc: string): string {
  // Strip trailing LinkedIn JSON metadata
  const match = desc.search(/\},"[a-zA-Z]/);
  if (match > 0 && match > desc.length * 0.5) {
    desc = desc.substring(0, match).trim();
  }
  // Clean LinkedIn page scrapes
  return cleanLinkedInContent(desc);
}

/**
 * Build description from job_description, falling back to job_highlights,
 * then to fetching the apply URL when both are missing.
 */
async function buildDescription(job: Record<string, unknown>): Promise<string> {
  const desc = (job.job_description || "") as string;
  if (desc.trim()) return cleanDescription(desc);

  const highlights = job.job_highlights as Record<string, string[]> | undefined;
  if (highlights) {
    const sections: string[] = [];
    for (const [heading, items] of Object.entries(highlights)) {
      if (Array.isArray(items) && items.length > 0) {
        sections.push(`${heading}:\n${items.map((i) => `• ${i}`).join("\n")}`);
      }
    }
    if (sections.length > 0) return sections.join("\n\n");
  }

  // Last resort: fetch description from the job page itself
  const applyUrl = (job.job_apply_link || "") as string;
  if (applyUrl) {
    try {
      const pageText = await fetchPageContent(applyUrl, 10000);
      if (pageText && pageText.length >= 100) return cleanLinkedInContent(pageText);
    } catch {
      // Failed to fetch — continue with empty description
    }
  }

  return "";
}

function extractSkills(job: Record<string, unknown>): string[] {
  // If description was missing, highlights were used as description — don't duplicate
  const desc = (job.job_description || "") as string;
  if (!desc.trim()) return [];

  const highlights = job.job_highlights as Record<string, string[]> | undefined;
  if (!highlights?.Qualifications) return [];
  // Only keep short items that look like skills, not paragraph text
  return highlights.Qualifications.filter((q) => q.length <= 100).slice(0, 10);
}

function extractSeniority(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("staff")) return "staff";
  if (t.includes("principal")) return "principal";
  if (t.includes("lead")) return "lead";
  if (t.includes("senior") || t.includes("sr")) return "senior";
  if (t.includes("junior") || t.includes("jr")) return "junior";
  if (t.includes("director")) return "director";
  if (t.includes("vp") || t.includes("vice president")) return "vp";
  if (t.includes("cto")) return "cto";
  return "mid";
}
