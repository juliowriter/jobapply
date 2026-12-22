import { XMLParser } from "fast-xml-parser";
import { JobSearchResult, SearchParams } from "../types";
import { isUSApplicable } from "../location-filter";
import { shouldRejectJob } from "../hard-filters";
import { hasExcluded } from "../keyword-match";
import { decodeHtmlEntities } from "@/lib/html-entities";

const FEEDS = [
  "https://weworkremotely.com/categories/remote-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss",
];

export async function searchWeWorkRemotely(params: SearchParams): Promise<JobSearchResult[]> {
  const results: JobSearchResult[] = [];
  let succeeded = 0;
  const parser = new XMLParser({ ignoreAttributes: false });
  const titleLower = params.jobTitles.map((t) => t.toLowerCase());
  const keywordsLower = params.keywords.map((k) => k.toLowerCase());

  for (const feedUrl of FEEDS) {
    try {
      const res = await fetch(feedUrl, {
        headers: { "User-Agent": "JobApply/1.0" },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) {
        console.error(`WeWorkRemotely: HTTP ${res.status}`);
        continue;
      }

      const xml = await res.text();
      succeeded++;
      const parsed = parser.parse(xml);
      const items = parsed?.rss?.channel?.item || [];
      const itemList = Array.isArray(items) ? items : [items];

      for (const item of itemList) {
        const jobTitle = (item.title || "").toString();
        const description = (item.description || "").toString();
        const titleCheck = jobTitle.toLowerCase();
        const descCheck = description.toLowerCase();

        // Match against job titles or keywords
        // A target title matches when all of its meaningful words appear in the
        // job title ("Senior Software Engineer" -> "software" + "engineer"), so
        // a seniority word alone no longer matches every senior posting
        const matches =
          titleLower.some((t) => titleMatches(titleCheck, t)) ||
          keywordsLower.some((k) => titleCheck.includes(k) || descCheck.includes(k));

        if (!matches && titleLower.length > 0) continue;

        // Filter to US-applicable jobs only
        const region = (item.region || "").toString();
        if (!isUSApplicable(region)) continue;

        // Exclude (word-boundary match, see keyword-match.ts)
        if (hasExcluded(`${jobTitle} ${description}`, params.excludedKeywords)) continue;

        // Hard filter: reject clearance, wrong field, non-tech roles
        const rejection = shouldRejectJob(jobTitle, stripHtml(description), params.jobTitles, params.excludeClearanceJobs);
        if (rejection.reject) continue;

        const link = item.link || item.guid || "";
        const company = extractCompany(jobTitle);
        const cleanTitle = jobTitle.replace(company + ":", "").replace(company + " - ", "").trim();

        results.push({
          source: "weworkremotely",
          sourceId: link || `wwr-${Date.now()}-${Math.random()}`,
          sourceUrl: link,
          title: cleanTitle || jobTitle,
          company: company || "Unknown",
          location: region || "Remote",
          workType: "remote",
          employmentType: "full_time",
          description: stripHtml(description),
          descriptionHtml: description,
          postedAt: item.pubDate ? new Date(item.pubDate) : undefined,
          rawData: { title: jobTitle, link, pubDate: item.pubDate },
        });
      }
    } catch (err) {
      console.error(`WWR feed error:`, err);
    }
  }

  // An outage must not look like "no jobs found"
  if (succeeded === 0) throw new Error("WeWorkRemotely could not be reached");
  return results;
}

function extractCompany(title: string): string {
  const parts = title.split(":");
  if (parts.length > 1) return parts[0].trim();
  const dashParts = title.split(" - ");
  if (dashParts.length > 1) return dashParts[0].trim();
  return "";
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

const SENIORITY_WORDS = new Set(["senior", "sr", "sr.", "junior", "jr", "jr.", "lead", "staff", "principal", "mid", "mid-level", "entry", "level", "i", "ii", "iii", "iv"]);

function titleMatches(jobTitleLower: string, targetLower: string): boolean {
  const words = targetLower.split(/[\s/,-]+/).filter((w) => w && !SENIORITY_WORDS.has(w));
  if (words.length === 0) return jobTitleLower.includes(targetLower.trim());
  return words.every((w) => jobTitleLower.includes(w));
}
