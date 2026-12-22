import type { JobSearchResult } from "./types";

const PERIODS_PER_YEAR: Record<string, number> = {
  hourly: 2080, daily: 260, weekly: 52, monthly: 12, yearly: 1,
};

/**
 * True only when the listing states a pay range whose top is below the user's
 * yearly minimum. Unknown pay, unclear periods and other currencies are kept.
 */
export function isBelowMinSalary(
  job: Pick<JobSearchResult, "salaryMin" | "salaryMax" | "salaryPeriod" | "salaryCurrency">,
  minSalary: number | null | undefined,
  currency = "USD",
): boolean {
  const top = job.salaryMax || job.salaryMin;
  if (!minSalary || !top) return false;
  if (job.salaryCurrency && job.salaryCurrency.toUpperCase() !== currency.toUpperCase()) return false;
  const yearly = top * PERIODS_PER_YEAR[job.salaryPeriod || "yearly"];
  // Under 10,000 a year means the period was misread, not that the job pays that
  return yearly >= 10_000 && yearly < minSalary;
}

/**
 * Identity of a job regardless of source. On-site roles keep their location,
 * because companies post the same title in several cities.
 */
export function jobContentKey(
  title: string,
  company: string,
  workType: string,
  location: string | null | undefined,
): string {
  const norm = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ").trim();
  const place = workType === "remote" ? "remote" : norm(location || "");
  return `${norm(title)}|${norm(company)}|${place}`;
}

export const REQUIREMENT_LEVELS = ["strict", "balanced", "open"] as const;
export type RequirementLevel = (typeof REQUIREMENT_LEVELS)[number];

export interface JobRequirement {
  name: string;
  /** The job is built around it, or it is a mandatory credential */
  core: boolean;
  /** What the profile says about it; empty when missing */
  evidence: string;
  /** close: an equivalent skill, never counted as missing */
  status: "met" | "close" | "missing";
}

/**
 * Decide from the checked must-haves whether to show a job. The AI only
 * reports facts; the rule lives here so it is predictable and testable.
 */
export function decideMatch(
  verdict: { relevant: boolean; score: number; requirements: JobRequirement[] },
  level: RequirementLevel,
): { show: boolean; score: number; missing: string[] } {
  const gaps = verdict.requirements.filter((r) => r.status === "missing");
  const missing = gaps.map((r) => r.name);
  const core = gaps.some((r) => r.core);
  const blocked =
    level === "strict" ? gaps.length > 0
    : level === "balanced" ? core || gaps.length >= 2
    : false;
  // A high score next to an unmet must-have would be misleading
  const cap = core ? 40 : gaps.length >= 2 ? 50 : gaps.length === 1 ? 70 : 100;
  return { show: verdict.relevant && !blocked, score: Math.min(verdict.score, cap), missing };
}

/** "5+ years Microsoft Azure experience" → "Azure"; "Docker and Kubernetes" → both */
function skillNames(requirement: string): string[] {
  return requirement
    .split(/,|\/|&| and | or /i)
    .map((part) => part
      .replace(/^\s*(\d+\s*[+–-]?\s*\d*\s*\+?\s*years?('|’)?\s*(of\s+)?)/i, "")
      .replace(/\s+(experience|expertise|knowledge|skills?|platforms?|development)$/i, "")
      .replace(/^microsoft\s+azure\b/i, "Azure")
      .trim())
    .filter((name) => name.length > 1);
}

/** Skills that keep jobs away, most frequent first, without those already in the profile. */
export function countMissingSkills(
  jobs: JobRequirement[][], profileSkills: string[],
): { name: string; jobs: number }[] {
  const known = new Set(profileSkills.map((s) => s.toLowerCase().trim()));
  const counts = new Map<string, { name: string; jobs: number }>();
  for (const requirements of jobs) {
    const names = requirements.filter((r) => r.status === "missing").flatMap((r) => skillNames(r.name));
    const perJob = new Map(names.map((n) => [n.toLowerCase(), n]));
    perJob.forEach((name, key) => {
      if (known.has(key)) return;
      const entry = counts.get(key) ?? { name, jobs: 0 };
      entry.jobs++;
      counts.set(key, entry);
    });
  }
  return Array.from(counts.values()).filter((c) => c.jobs >= 2).sort((a, b) => b.jobs - a.jobs || a.name.localeCompare(b.name));
}
