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
