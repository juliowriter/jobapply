import { readCache, writeCache } from "@/lib/source-cache";
import { SourcePausedError, loadQuota, mayRequest, parseQuota, saveQuota } from "../quota";
import { JobSearchResult, SearchParams } from "../types";
import { shouldRejectJob } from "../hard-filters";
import { hasExcluded } from "../keyword-match";
import { fetchPageContent, cleanLinkedInContent } from "@/lib/fetch-page";

const BASE_URL = "https://jsearch.p.rapidapi.com/search";

// Low-quality or misleading job sites, matched by name
const EXCLUDED_PUBLISHERS = [
  "Talent.com", "BeBee", "Jooble", "Ladders", "Adzuna", "Lensa",
  "Learn4Good", "Trabajo.org", "Jobrapido.com", "Snagajob", "Recruit.net",
  "Jobilize", "Salary.com", "Jobgether", "PostJobFree", "Tarta.ai", "JobLeads",
  "HireLane",
].map((p) => p.toLowerCase());

// Free web hosting used by throwaway "job sites" (HireLane, Hiredock, Hireza, Flexionis).
// Matched by address, because these sites come back under new names.
const EXCLUDED_HOSTS = ["lovestoblog.com", "kesug.com", "wuaze.com"];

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
 * Caps at 15 unique terms.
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

/** Most requests one search may spend. The plan's monthly quota is small and shared by every user. */
export const MAX_REQUESTS_PER_SEARCH = 4;
export interface JSearchQuery {
  query: string;
  remoteOnly: boolean;
}

/**
 * Turn titles and locations into at most MAX_REQUESTS_PER_SEARCH queries. Each
 * request returns one page and costs one quota unit. Titles that don't fit are
 * rotated in by `rotation` on later days.
 * Don't join titles with OR: tested 2026-12, many combinations return nothing.
 */
export function planQueries(params: SearchParams, rotation = 0): JSearchQuery[] {
  const titles = Array.from(deduplicateSearchTerms(params.jobTitles).map((t) => t.replace(/["()]/g, " ").trim()).filter(Boolean));
  if (titles.length === 0) return [];

  const isRemote = (v: string) => v.toLowerCase() === "remote";
  const physical = params.locations.filter((l) => !isRemote(l));
  const wantsRemote = params.workTypes.some(isRemote) || params.locations.some(isRemote);
  const onlyRemote = params.workTypes.length > 0 && params.workTypes.every(isRemote);

  // "" = nationwide. Remote-only users don't need a query per city.
  const places: { location: string; remoteOnly: boolean }[] = [];
  if (wantsRemote || physical.length === 0) {
    // With cities configured, nationwide on-site results would be filtered out anyway
    places.push({ location: "", remoteOnly: onlyRemote || physical.length > 0 });
  }
  if (!onlyRemote) {
    for (const location of rotate(physical, rotation)) places.push({ location, remoteOnly: false });
  }

  const used = places.slice(0, MAX_REQUESTS_PER_SEARCH);
  const titlesPerPlace = Math.max(1, Math.floor(MAX_REQUESTS_PER_SEARCH / used.length));
  const covered = rotate(titles, rotation * titlesPerPlace).slice(0, titlesPerPlace);

  // remote_jobs_only alone is ignored by the API; the word "remote" makes it work
  return used.flatMap(({ location, remoteOnly }) => covered.map((title) => ({
    query: title + (location ? ` in ${location}` : remoteOnly ? " remote" : ""),
    remoteOnly,
  })));
}

function rotate<T>(items: T[], by: number): T[] {
  if (items.length === 0) return items;
  const n = by % items.length;
  return [...items.slice(n), ...items.slice(0, n)];
}

export async function searchJSearch(params: SearchParams): Promise<JobSearchResult[]> {
  const apiKey = process.env.JSEARCH_API_KEY;
  if (!apiKey) throw new Error("JSearch: no API key configured");

  const queries = planQueries(params, Math.floor(Date.now() / 86_400_000));
  console.log(`JSearch: ${queries.length} requests for ${params.jobTitles.length} titles`);

  const results: JobSearchResult[] = [];
  const seen = new Set<string>();
  let succeeded = 0;
  let lastError = "";

  for (const [i, query] of Array.from(queries.entries())) {
    if (i > 0) await sleep(1000);
    try {
      const jobs = await fetchJobs(apiKey, query);
      succeeded++;
      for (const job of jobs) {
        const jobId = String(job.job_id || "");
        if (!jobId || seen.has(jobId)) continue;
        seen.add(jobId);
        const parsed = await parseJob(job, params);
        if (parsed) results.push(parsed);
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.error("JSearch request failed:", lastError);
      if (err instanceof SourcePausedError) {
        if (succeeded === 0) throw err;
        break;
      }
    }
  }

  // An outage must not look like "no jobs found"
  if (queries.length > 0 && succeeded === 0) throw new Error(lastError || "JSearch failed");
  return results;
}

async function fetchJobs(apiKey: string, { query, remoteOnly }: JSearchQuery): Promise<Record<string, unknown>[]> {
  const url = new URL(BASE_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("page", "1");
  url.searchParams.set("num_pages", "1"); // every page is billed as a request
  url.searchParams.set("date_posted", "week"); // fixed, so repeat searches share the cache
  url.searchParams.set("country", "us");
  if (remoteOnly) url.searchParams.set("remote_jobs_only", "true");

  // Shared by all users: the monthly quota is small
  const cached = await readCache<Record<string, unknown>[]>(url.toString());
  if (cached) return cached;
  if (!mayRequest(await loadQuota("jsearch"))) throw new SourcePausedError("JSearch paused to spread the monthly quota");

  const res = await fetchWithBackoff(url.toString(), {
    "x-rapidapi-host": "jsearch.p.rapidapi.com",
    "x-rapidapi-key": apiKey,
  });
  const quota = parseQuota(res.headers);
  if (quota) await saveQuota("jsearch", quota);
  if (res.status === 429 || res.status === 403) throw new SourcePausedError(`JSearch: ${res.status} quota or access refused`);
  if (!res.ok) throw new Error(`JSearch: ${res.status} ${res.statusText}`);
  const data = await res.json();
  const jobs = Array.isArray(data.data) ? data.data : [];
  await writeCache(url.toString(), jobs, 24 * 3_600_000);
  return jobs;
}

/**
 * The API can exclude publishers itself, but only after counting the request,
 * and it then drops jobs that a good site also lists.
 */
export function onlyOnExcludedSites(job: Record<string, unknown>): boolean {
  const options = Array.isArray(job.apply_options) ? (job.apply_options as ApplyOption[]) : [];
  const listings = [{ publisher: job.job_publisher, apply_link: job.job_apply_link }, ...options]
    .filter((o) => typeof o?.publisher === "string" || typeof o?.apply_link === "string");
  return listings.length > 0 && listings.every((o) => isExcludedSite(o.publisher, o.apply_link));
}

interface ApplyOption {
  publisher?: unknown;
  apply_link?: unknown;
}

function isExcludedSite(publisher: unknown, link: unknown): boolean {
  if (typeof publisher === "string" && EXCLUDED_PUBLISHERS.some((x) => publisher.toLowerCase().includes(x))) return true;
  if (typeof link !== "string" || !URL.canParse(link)) return false;
  const host = new URL(link).hostname.toLowerCase();
  return EXCLUDED_HOSTS.some((x) => host === x || host.endsWith(`.${x}`));
}

/** Map an API job to our shape, or null when a filter rejects it. */
async function parseJob(job: Record<string, unknown>, params: SearchParams): Promise<JobSearchResult | null> {
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const num = (v: unknown) => (typeof v === "number" && v > 0 ? Math.round(v) : undefined);

  if (job.job_is_expired === true) return null;
  const expiresAt = new Date(str(job.job_offer_expiration_datetime_utc));
  if (!isNaN(expiresAt.getTime()) && expiresAt < new Date()) return null;

  if (onlyOnExcludedSites(job)) return null;

  const title = str(job.job_title);
  const description = await buildDescription(job);
  // Word-boundary match (see keyword-match.ts): ".net" inside a stack list must not reject a job
  if (hasExcluded(`${title} ${description}`, params.excludedKeywords)) return null;
  if (shouldRejectJob(title, description, params.jobTitles, params.excludeClearanceJobs).reject) return null;

  const place = [str(job.job_city), str(job.job_state)].filter(Boolean).join(", ");
  const postedAt = new Date(str(job.job_posted_at_datetime_utc));
  return {
    source: "jsearch",
    sourceId: str(job.job_id),
    sourceUrl: getBestApplyLink(job),
    title,
    company: str(job.employer_name),
    companyLogoUrl: str(job.employer_logo) || undefined,
    location: `${place} ${str(job.job_country)}`.trim() || undefined,
    workType: detectWorkType(job.job_is_remote === true, title, description),
    employmentType: mapEmploymentType(job.job_employment_types ?? job.job_employment_type),
    description,
    salaryMin: num(job.job_min_salary),
    salaryMax: num(job.job_max_salary),
    salaryCurrency: str(job.job_salary_currency).slice(0, 3) || undefined,
    salaryPeriod: mapSalaryPeriod(str(job.job_salary_period)),
    requiredSkills: extractSkills(job),
    seniorityLevel: extractSeniority(title),
    postedAt: isNaN(postedAt.getTime()) ? undefined : postedAt,
    rawData: job,
  };
}

/** The API only says remote or not; hybrid roles have to be read from the text. */
export function detectWorkType(isRemote: boolean, title: string, description: string): JobSearchResult["workType"] {
  if (isRemote) return "remote";
  if (/\bhybrid\b/i.test(title)) return "hybrid";
  return /\bhybrid[\s-]+(work|role|position|schedule|model|remote|office|environment|arrangement|opportunity)|\b(work|position|role|schedule|location|workplace)( type| model| arrangement)?( is|:)? hybrid\b/i.test(description)
    ? "hybrid"
    : "onsite";
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** GET with one retry on 429/5xx (retries may count against the quota): honors Retry-After, else waits 2s. */
async function fetchWithBackoff(url: string, headers: Record<string, string>, maxRetries = 1): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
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
 * preferring trusted publishers over the default link, and any site over an excluded one.
 */
export function getBestApplyLink(job: Record<string, unknown>): string {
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

  if (isExcludedSite(job.job_publisher, defaultLink)) {
    const other = applyOptions.find((o) => o?.apply_link && !isExcludedSite(o.publisher, o.apply_link));
    if (other?.apply_link) return other.apply_link;
  }
  return defaultLink;
}

/** Accepts the API's list (["FULLTIME"]) or its label ("Full-time", "Full-time and Contractor"). */
export function mapEmploymentType(value: unknown): JobSearchResult["employmentType"] {
  const t = (Array.isArray(value) ? String(value[0] ?? "") : String(value ?? "")).toUpperCase().replace(/[^A-Z]/g, "");
  if (t.startsWith("FULLTIME")) return "full_time";
  if (t.startsWith("PARTTIME")) return "part_time";
  if (t.startsWith("CONTRACT")) return "contract";
  if (t.startsWith("INTERN")) return "internship";
  return "unknown";
}

function mapSalaryPeriod(period: string): JobSearchResult["salaryPeriod"] {
  const p = period.toUpperCase();
  if (p.startsWith("MONTH")) return "monthly";
  if (p.startsWith("WEEK")) return "weekly";
  if (p.startsWith("DAY") || p === "DAILY") return "daily";
  if (p.startsWith("HOUR")) return "hourly";
  if (p.startsWith("YEAR") || p === "ANNUAL") return "yearly";
  return undefined;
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

export function extractSeniority(title: string): string {
  const has = (words: string) => new RegExp(`\\b(${words})\\b`, "i").test(title);
  if (has("staff")) return "staff";
  if (has("principal")) return "principal";
  if (has("cto|chief technology officer")) return "cto";
  if (has("vp|vice president")) return "vp";
  if (has("director")) return "director";
  if (has("lead")) return "lead";
  if (has("senior|sr")) return "senior";
  if (has("junior|jr")) return "junior";
  return "mid";
}
