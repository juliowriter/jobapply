import { describe, it, expect } from "vitest";
import { mayRequest, parseQuota } from "@/services/job-search/quota";
import { parseHimalayasJob } from "@/services/job-search/sources/himalayas";
import { formatSalary } from "@/lib/format-salary";

const DAY = 86_400_000;

describe("JSearch quota guard", () => {
  const now = Date.UTC(2026, 11, 22);
  const quota = (remaining: number, days: number) => ({ limit: 200, remaining, resetsAt: now + days * DAY });
  it("allows normal use and a busy first day", () => {
    expect(mayRequest(null, now)).toBe(true);
    expect(mayRequest(quota(195, 20), now)).toBe(true);
    expect(mayRequest(quota(170, 30), now)).toBe(true);
  });
  it("pauses when spending runs ahead of the month, and resumes later", () => {
    expect(mayRequest(quota(90, 25), now)).toBe(false);
    expect(mayRequest(quota(90, 15), now)).toBe(true);
    expect(mayRequest(quota(0, 1), now)).toBe(false);
  });
  it("resumes once the quota has renewed", () => {
    expect(mayRequest(quota(0, -1), now)).toBe(true);
  });
  it("reads the API headers", () => {
    const h = new Headers({ "x-ratelimit-requests-limit": "200", "x-ratelimit-requests-remaining": "195", "x-ratelimit-requests-reset": "60" });
    expect(parseQuota(h, now)).toEqual({ limit: 200, remaining: 195, resetsAt: now + 60_000 });
    expect(parseQuota(new Headers(), now)).toBeNull();
  });
});

describe("parseHimalayasJob", () => {
  const now = 1_797_950_000_000;
  const raw = {
    title: "Senior Java Consultant", companyName: "Ensono", employmentType: "Full Time", minSalary: 120000, maxSalary: 165000,
    salaryPeriod: "annual", currency: "USD", seniority: ["Senior"], locationRestrictions: ["United States"],
    description: "<p>Build &amp; run</p><ul><li>Java</li></ul>", pubDate: 1797940578, expiryDate: 1803124577,
    guid: "https://himalayas.app/companies/ensono/jobs/senior-java-consultant",
    applicationLink: "https://himalayas.app/companies/ensono/jobs/senior-java-consultant?utm_source=api",
  };
  it("maps a job and keeps the application link unchanged", () => {
    expect(parseHimalayasJob(raw, now)).toMatchObject({
      sourceUrl: raw.applicationLink, sourceId: raw.guid, workType: "remote", employmentType: "full_time", salaryPeriod: "yearly",
      seniorityLevel: "senior", description: "Build & run\nJava", expiresAt: new Date(1803124577000),
    });
  });
  it("drops expired jobs, foreign-only jobs and jobs without a link", () => {
    expect(parseHimalayasJob({ ...raw, expiryDate: 1797940000 }, now)).toBeNull();
    expect(parseHimalayasJob({ ...raw, locationRestrictions: ["Germany"] }, now)).toBeNull();
    expect(parseHimalayasJob({ ...raw, applicationLink: "" }, now)).toBeNull();
  });
  it("accepts worldwide jobs", () => {
    expect(parseHimalayasJob({ ...raw, locationRestrictions: [] }, now)?.location).toBe("Worldwide");
  });
});

it("formatSalary shows the period for non-yearly pay", () => {
  expect(formatSalary(120000, 150000, "USD", "yearly")).toBe("$120k - $150k");
  expect(formatSalary(45, 60, "USD", "hourly")).toBe("$45 - $60/hour");
  expect(formatSalary(null, 67500)).toBe("Up to $67.5k");
  expect(formatSalary(70000, null, "EUR")).toBe("EUR 70k+");
  expect(formatSalary(null, null)).toBe("");
});
