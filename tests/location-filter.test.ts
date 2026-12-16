import { describe, it, expect } from "vitest";
import { isUSApplicable } from "@/services/job-search/location-filter";

describe("isUSApplicable", () => {
  it.each(["Remote - US", "New York, NY", "United States", "USA", "Austin, TX", ""])("accepts %s", (loc) => {
    expect(isUSApplicable(loc)).toBe(true);
  });

  it.each(["Berlin, Germany", "London, UK", "Remote - Europe only"])("rejects %s", (loc) => {
    expect(isUSApplicable(loc)).toBe(false);
  });
});
