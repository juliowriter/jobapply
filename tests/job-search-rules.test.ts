import { describe, it, expect } from "vitest";
import { locationMatches, matchesSearchPreferences } from "@/services/job-search/location-filter";
import { isBelowMinSalary, jobContentKey } from "@/services/job-search/job-rules";
import {
  getBestApplyLink, onlyOnExcludedSites, planQueries, mapEmploymentType, extractSeniority, detectWorkType, MAX_REQUESTS_PER_SEARCH,
} from "@/services/job-search/sources/jsearch";

describe("locationMatches", () => {
  it.each([
    ["Orlando, Florida US", "Orlando, FL"],
    ["Orlando, FL 32801", "Orlando, FL"],
    ["Miami, Florida US", "Orlando, FL"], // same state is accepted
    ["Dallas, Texas US", "Dallas texas"],
    ["Portland, OR", "Portland, Oregon"],
    ["New York, NY", "New York"],
    ["Washington, District of Columbia US", "Washington, DC"],
    ["Denver, Colorado US", "United States"],
  ])("%s matches %s", (job, user) => expect(locationMatches(job, user)).toBe(true));

  it.each([
    ["Chicago, Illinois US", "San Diego, CA"],
    ["Orlando, Florida US", "Portland, OR"],
    ["Portland, Maine US", "Portland, OR"],
    ["Washington, District of Columbia US", "Seattle, WA"],
    ["Charleston, West Virginia US", "Richmond, VA"],
    ["Little Rock, Arkansas US", "Wichita, KS"],
  ])("%s does not match %s", (job, user) => expect(locationMatches(job, user)).toBe(false));

  it("keeps remote jobs for a user who wants remote plus a city", () => {
    expect(matchesSearchPreferences("Austin, Texas US", "remote", "", ["Orlando, FL", "Remote"], ["remote"])).toBe(true);
    expect(matchesSearchPreferences("Austin, Texas US", "onsite", "", ["Orlando, FL", "Remote"], ["remote", "onsite"])).toBe(false);
  });
});

describe("isBelowMinSalary", () => {
  it("rejects only stated pay below the minimum", () => {
    expect(isBelowMinSalary({ salaryMin: 40000, salaryMax: 50000, salaryPeriod: "yearly" }, 60000)).toBe(true);
    expect(isBelowMinSalary({ salaryMin: 40000, salaryMax: 70000, salaryPeriod: "yearly" }, 60000)).toBe(false);
    expect(isBelowMinSalary({ salaryMax: 20, salaryPeriod: "hourly" }, 60000)).toBe(true);
    expect(isBelowMinSalary({ salaryMax: 50, salaryPeriod: "hourly" }, 60000)).toBe(false);
  });
  it("keeps unknown pay, other currencies and misread periods", () => {
    expect(isBelowMinSalary({}, 60000)).toBe(false);
    expect(isBelowMinSalary({ salaryMax: 40000, salaryCurrency: "EUR" }, 60000)).toBe(false);
    expect(isBelowMinSalary({ salaryMax: 45 }, 60000)).toBe(false);
    expect(isBelowMinSalary({ salaryMax: 40000 }, null)).toBe(false);
  });
});

describe("jobContentKey", () => {
  it("ignores source formatting, but keeps on-site cities apart", () => {
    expect(jobContentKey("Sr. Engineer - C++", "Acme, Inc.", "remote", "USA"))
      .toBe(jobContentKey("sr engineer c++", "ACME Inc", "remote", "Anywhere"));
    expect(jobContentKey("Nurse", "Acme", "onsite", "Austin, Texas US"))
      .not.toBe(jobContentKey("Nurse", "Acme", "onsite", "Dallas, Texas US"));
  });
});

describe("JSearch", () => {
  const base = { workTypes: [], keywords: [], excludedKeywords: [] };
  const titles = Array.from({ length: 29 }, (_, i) => `Job Title${i}`);
  const cities = ["Orlando, FL", "Lake Mary, FL", "Oviedo, FL", "Winter Park, FL", "Tampa, FL"];

  it.each([
    [titles, [...cities, "Remote"], ["remote", "hybrid", "onsite"]],
    [titles, ["Remote"], ["remote"]],
    [["Nurse"], [], []],
    [["Nurse", "Medic"], ["Dallas"], ["onsite"]],
  ])("never plans more than the request limit", (jobTitles, locations, workTypes) => {
    const plan = planQueries({ ...base, jobTitles, locations, workTypes });
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.length).toBeLessThanOrEqual(MAX_REQUESTS_PER_SEARCH);
  });
  it("plans no city queries for remote-only users", () => {
    expect(planQueries({ ...base, jobTitles: ["Nurse"], locations: ["Orlando, FL"], workTypes: ["remote"] }))
      .toEqual([{ query: "Nurse remote", remoteOnly: true }]);
  });
  it("drops jobs found only on excluded sites", () => {
    expect(onlyOnExcludedSites({ job_publisher: "Jooble", apply_options: [{ publisher: "BeBee" }] })).toBe(true);
    expect(onlyOnExcludedSites({ job_publisher: "Jooble", apply_options: [{ publisher: "LinkedIn" }] })).toBe(false);
    expect(onlyOnExcludedSites({})).toBe(false);
  });
  it("drops HireLane and throwaway sites on free hosting", () => {
    const at = (job_publisher: string, job_apply_link?: unknown, apply_options?: unknown) =>
      onlyOnExcludedSites({ job_publisher, job_apply_link, apply_options });
    const blog = "https://dailyjobs.30n.lovestoblog.com/job/x/";
    expect(at("HireLane", "https://hirelane.example/job")).toBe(true);
    expect(at("New Name", blog, [{ publisher: "New Name", apply_link: blog }])).toBe(true);
    expect(at("HireLane", blog, [{ publisher: "LinkedIn", apply_link: "https://www.linkedin.com/jobs/1" }])).toBe(false);
    expect(at("Acme", "https://notkesug.com/job")).toBe(false);
    expect(at("Acme", "https://acme.com/?ref=kesug.com")).toBe(false);
    expect(at("Acme", "not a link")).toBe(false);
    expect(at("Acme", null, [null])).toBe(false);
  });
  it("never links to a blocked site when another one has the job", () => {
    const blog = "https://dailyjobs.30n.lovestoblog.com/job/x/";
    const link = (apply_options: unknown) => getBestApplyLink({ job_publisher: "HireLane", job_apply_link: blog, apply_options });
    expect(link([{ publisher: "HireLane", apply_link: blog }, { publisher: "Acme Careers", apply_link: "https://acme.com/1" }])).toBe("https://acme.com/1");
    expect(link([{ publisher: "Acme", apply_link: "https://acme.com/1" }, { publisher: "LinkedIn", apply_link: "https://www.linkedin.com/jobs/1" }])).toBe("https://www.linkedin.com/jobs/1");
    expect(getBestApplyLink({ job_publisher: "Acme", job_apply_link: "https://acme.com/2", apply_options: [{ publisher: "Dice", apply_link: "https://dice.com/2" }] })).toBe("https://acme.com/2");
  });
  it("reaches every title over successive days", () => {
    const seen = new Set<string>();
    for (let day = 0; day < 30; day++) {
      for (const q of planQueries({ ...base, jobTitles: titles.slice(0, 15), locations: cities, workTypes: ["onsite"] }, day)) {
        titles.forEach((t) => { if (new RegExp(`${t}\\b`).test(q.query)) seen.add(t); });
      }
    }
    expect(seen.size).toBe(15);
  });

  it("maps employment types in both API formats", () => {
    expect(mapEmploymentType(["FULLTIME"])).toBe("full_time");
    expect(mapEmploymentType("Full-time")).toBe("full_time");
    expect(mapEmploymentType("Contractor")).toBe("contract");
    expect(mapEmploymentType(undefined)).toBe("unknown");
  });
  it("matches seniority on whole words", () => {
    expect(extractSeniority("Independent Contractor")).toBe("mid");
    expect(extractSeniority("CTO")).toBe("cto");
    expect(extractSeniority("Sr. Engineer")).toBe("senior");
    expect(extractSeniority("Director of Sales")).toBe("director");
  });
  it("detects hybrid work but not hybrid technology", () => {
    expect(detectWorkType(false, "Engineer", "This is a hybrid role in Tampa")).toBe("hybrid");
    expect(detectWorkType(false, "Engineer", "You will run our hybrid cloud platform")).toBe("onsite");
    expect(detectWorkType(true, "Engineer (Hybrid)", "")).toBe("remote");
  });
});
