import { JobSearchResult, SearchParams } from "../types";
import { isUSApplicable } from "../location-filter";
import { shouldRejectJob } from "../hard-filters";
import { hasExcluded } from "../keyword-match";
import { decodeHtmlEntities } from "@/lib/html-entities";

const BASE_URL = "https://remotive.com/api/remote-jobs";

// Words to skip when extracting search terms from job titles
const STOP_WORDS = new Set([
  "senior", "junior", "lead", "staff", "principal", "chief", "head",
  "remote", "full", "time", "part", "with", "that", "this", "from",
  "and", "the", "for", "our", "role", "position", "job", "hire",
]);

/**
 * Extract short, effective search terms from job titles.
 * Full titles like "Staff Software Engineer" return 0 results on Remotive.
 * Single keywords like "engineer" or "developer" work much better.
 */
function extractSearchTerms(jobTitles: string[]): string[] {
  const terms = new Set<string>();
  for (const title of jobTitles) {
    const words = title.toLowerCase().split(/\s+/);
    for (const word of words) {
      if (word.length > 3 && !STOP_WORDS.has(word)) {
        terms.add(word);
      }
    }
  }
  // Cap at 5 unique terms to avoid redundant API calls
  return Array.from(terms).slice(0, 5);
}

export async function searchRemotive(params: SearchParams): Promise<JobSearchResult[]> {
  const results: JobSearchResult[] = [];
  let succeeded = 0;
  const seen = new Set<string>();

  const searchTerms = extractSearchTerms(params.jobTitles);
  if (searchTerms.length === 0) searchTerms.push("developer");

  for (const term of searchTerms) {
    try {
      const url = new URL(BASE_URL);
      // No category filter — Remotive has too few listings for category restriction
      url.searchParams.set("search", term);
      url.searchParams.set("limit", "50");

      const res = await fetch(url.toString(), {
        headers: { "User-Agent": "JobApply/1.0" },
        signal: AbortSignal.timeout(30000),
      });

      if (!res.ok) {
        console.error(`Remotive: HTTP ${res.status}`);
        continue;
      }

      const data = await res.json();
      succeeded++;
      const jobs = data.jobs || [];

      for (const job of jobs) {
        // Dedup within this search (different terms may return same jobs)
        const sourceId = String(job.id);
        if (seen.has(sourceId)) continue;
        seen.add(sourceId);

        // Filter to US-applicable jobs only
        if (!isUSApplicable(job.candidate_required_location)) continue;

        // Filter by excluded keywords (word-boundary match, see keyword-match.ts)
        if (hasExcluded(`${job.title || ""} ${job.description || ""}`, params.excludedKeywords)) continue;

        // Hard filter: reject clearance, wrong field, non-tech roles
        const rejection = shouldRejectJob(job.title || "", stripHtml(job.description || ""), params.jobTitles, params.excludeClearanceJobs);
        if (rejection.reject) continue;

        results.push({
          source: "remotive",
          sourceId,
          sourceUrl: job.url || `https://remotive.com/remote-jobs/${job.id}`,
          title: job.title || "",
          company: job.company_name || "",
          companyLogoUrl: job.company_logo || undefined,
          location: job.candidate_required_location || "Remote",
          workType: "remote",
          employmentType: mapJobType(job.job_type),
          description: stripHtml(job.description || ""),
          descriptionHtml: job.description,
          salaryMin: parseSalary(job.salary, "min"),
          salaryMax: parseSalary(job.salary, "max"),
          salaryCurrency: job.salary ? "USD" : undefined,
          salaryPeriod: job.salary ? "yearly" : undefined,
          requiredSkills: job.tags || [],
          postedAt: job.publication_date ? new Date(job.publication_date) : undefined,
          rawData: job,
        });
      }
    } catch (err) {
      console.error(`Remotive search error for "${term}":`, err);
    }
  }

  // An outage must not look like "no jobs found"
  if (succeeded === 0) throw new Error("Remotive could not be reached");
  return results;
}

function mapJobType(type: string): JobSearchResult["employmentType"] {
  if (!type) return "unknown";
  const t = type.toLowerCase();
  if (t.includes("full")) return "full_time";
  if (t.includes("part")) return "part_time";
  if (t.includes("contract")) return "contract";
  if (t.includes("freelance")) return "freelance";
  if (t.includes("intern")) return "internship";
  return "unknown";
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function parseSalary(salary: string | null, which: "min" | "max"): number | undefined {
  if (!salary) return undefined;
  const nums = salary.match(/[\d,]+/g);
  if (!nums || nums.length === 0) return undefined;
  const values = nums.map((n) => parseInt(n.replace(/,/g, "")));
  if (which === "min") return Math.min(...values);
  return Math.max(...values);
}
