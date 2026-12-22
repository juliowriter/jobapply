import { describe, it, expect } from "vitest";
import { countMissingSkills, decideMatch, type JobRequirement } from "@/services/job-search/job-rules";

const req = (name: string, status: JobRequirement["status"], core = false): JobRequirement => ({ name, status, core, evidence: status === "missing" ? "" : "x" });
const decide = (requirements: JobRequirement[], level: "strict" | "balanced" | "open", relevant = true) =>
  decideMatch({ relevant, score: 94, requirements }, level);

describe("decideMatch", () => {
  const small = [req("Java", "met", true), req("Kafka", "missing")];
  const two = [req("Kafka", "missing"), req("Redis", "missing")];
  const core = [req("ServiceNow", "missing", true)];

  it("applies each level", () => {
    expect([small, two, core].map((r) => decide(r, "strict").show)).toEqual([false, false, false]);
    expect([small, two, core].map((r) => decide(r, "balanced").show)).toEqual([true, false, false]);
    expect([small, two, core].map((r) => decide(r, "open").show)).toEqual([true, true, true]);
  });
  it("caps the score of jobs with gaps", () => {
    expect([[], small, two, core].map((r) => decide(r, "open").score)).toEqual([94, 70, 50, 40]);
  });
  it("never counts a close match as missing", () => {
    expect(decide([req("MySQL", "close", true), req("React", "close")], "strict")).toEqual({ show: true, score: 94, missing: [] });
  });
  it("shows jobs that state no requirements, but never the wrong field", () => {
    expect(decide([], "strict").show).toBe(true);
    expect(decide([], "open", false).show).toBe(false);
  });
});

describe("countMissingSkills", () => {
  it("merges name variants, splits lists and skips what the profile has", () => {
    const jobs = [
      [req("Microsoft Azure", "missing", true), req("Docker and Kubernetes", "missing")],
      [req("5+ years Azure experience", "missing"), req("Kubernetes", "missing"), req("Docker", "met")],
      [req("Azure", "missing"), req("azure", "missing"), req("Python", "missing")],
      [req("Python", "missing"), req("Cobol", "missing")],
    ];
    expect(countMissingSkills(jobs, ["python "])).toEqual([{ name: "Azure", jobs: 3 }, { name: "Kubernetes", jobs: 2 }]);
  });
});
