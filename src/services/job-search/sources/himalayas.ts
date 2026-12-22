import { decodeHtmlEntities } from "@/lib/html-entities";
import { readCache, writeCache } from "@/lib/source-cache";
import { hasExcluded } from "../keyword-match";
import { shouldRejectJob } from "../hard-filters";
import { isUSApplicable } from "../location-filter";
import type { JobSearchResult, SearchParams } from "../types";

/**
 * Himalayas (remote jobs). Conditions of their API terms, section 113:
 * - use `applicationLink` unchanged for applying
 * - name Himalayas as the source with a visible link ("via Himalayas" in the UI)
 * - remove jobs once they expire (removeExpiredJobs in ../index.ts)
 * - don't pass the jobs on to third parties (feeds, structured data)
 */

const BASE_URL = "https://himalayas.app/jobs/api/search";
const MAX_REQUESTS = 6;
const CACHE_MS = 6 * 3_600_000;

type RawJob = Record<string, unknown>;

export async function searchHimalayas(params: SearchParams): Promise<JobSearchResult[]> {
  const wantsRemote = params.workTypes.length === 0 ||
    [...params.workTypes, ...params.locations].some((v) => v.toLowerCase() === "remote");
  const titles = Array.from(new Set(params.jobTitles.map((t) => t.trim().toLowerCase()).filter(Boolean)));
  if (!wantsRemote || titles.length === 0) return [];

  // One title per request; long lists rotate daily so every title gets its turn
  const start = titles.length > MAX_REQUESTS ? (Math.floor(Date.now() / 86_400_000) * MAX_REQUESTS) % titles.length : 0;
  const queries = [...titles.slice(start), ...titles.slice(0, start)].slice(0, MAX_REQUESTS);

  const results = new Map<string, JobSearchResult>();
  let succeeded = 0;
  let lastError = "";
  for (const query of queries) {
    try {
      for (const raw of await fetchJobs(query)) {
        const job = parseHimalayasJob(raw);
        if (!job || results.has(job.sourceId)) continue;
        if (hasExcluded(`${job.title} ${job.description}`, params.excludedKeywords)) continue;
        if (shouldRejectJob(job.title, job.description || "", params.jobTitles, params.excludeClearanceJobs).reject) continue;
        results.set(job.sourceId, job);
      }
      succeeded++;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.error("Himalayas request failed:", lastError);
      if (lastError.includes("429")) break;
    }
  }
  if (succeeded === 0) throw new Error(lastError || "Himalayas failed");
  return Array.from(results.values());
}

async function fetchJobs(query: string): Promise<RawJob[]> {
  const url = `${BASE_URL}?${new URLSearchParams({ q: query, country: "US", sort: "recent", page: "1" })}`;
  const cached = await readCache<RawJob[]>(url);
  if (cached) return cached;

  const res = await fetch(url, {
    headers: { "User-Agent": "JobApply/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Himalayas: HTTP ${res.status}`);
  const data = await res.json();
  const jobs: RawJob[] = Array.isArray(data.jobs) ? data.jobs : [];
  await writeCache(url, jobs, CACHE_MS);
  return jobs;
}

const EMPLOYMENT: Record<string, JobSearchResult["employmentType"]> = {
  "full time": "full_time", "part time": "part_time", contractor: "contract", contract: "contract",
  temporary: "contract", freelance: "freelance", intern: "internship", internship: "internship",
};
const PERIOD: Record<string, JobSearchResult["salaryPeriod"]> = {
  annual: "yearly", yearly: "yearly", monthly: "monthly", weekly: "weekly", daily: "daily", hourly: "hourly",
};

/** Map an API job to our shape; null when it is unusable, expired or closed to US residents. */
export function parseHimalayasJob(raw: RawJob, now = Date.now()): JobSearchResult | null {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const num = (v: unknown) => (typeof v === "number" && v > 0 ? Math.round(v) : undefined);
  const date = (v: unknown) => (typeof v === "number" && v > 0 ? new Date(v * 1000) : undefined);
  const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

  const link = str(raw.applicationLink);
  const sourceId = str(raw.guid) || link;
  const html = str(raw.description);
  const countries = list(raw.locationRestrictions);
  const expiresAt = date(raw.expiryDate);
  if (!str(raw.title) || !/^https:\/\//.test(link)) return null;
  if (expiresAt && expiresAt.getTime() <= now) return null;
  if (countries.length > 0 && !countries.some((c) => isUSApplicable(c))) return null;

  return {
    source: "himalayas",
    sourceId,
    sourceUrl: link,
    title: str(raw.title),
    company: str(raw.companyName) || "Unknown",
    companyLogoUrl: str(raw.companyLogo) || undefined,
    location: countries.length === 0 ? "Worldwide" : countries.length <= 3 ? countries.join(", ") : `United States + ${countries.length - 1} countries`,
    workType: "remote",
    employmentType: EMPLOYMENT[str(raw.employmentType).toLowerCase()] || "unknown",
    description: decodeHtmlEntities(html.replace(/<\/(p|li|h[1-6]|div)>|<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, " "))
      .replace(/[^\S\n]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(),
    descriptionHtml: html,
    salaryMin: num(raw.minSalary),
    salaryMax: num(raw.maxSalary),
    salaryCurrency: str(raw.currency).slice(0, 3) || undefined,
    salaryPeriod: PERIOD[str(raw.salaryPeriod).toLowerCase()],
    seniorityLevel: list(raw.seniority)[0]?.toLowerCase(),
    postedAt: date(raw.pubDate),
    expiresAt,
    rawData: { guid: sourceId, categories: list(raw.categories) },
  };
}
