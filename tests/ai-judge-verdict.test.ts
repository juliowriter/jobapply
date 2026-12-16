import { describe, it, expect } from "vitest";
import { normalizeVerdict } from "@/services/job-search/ai-judge";

describe("normalizeVerdict", () => {
  it("coerces a string id and keeps a real boolean", () => {
    expect(normalizeVerdict({ id: "42", relevant: true, score: 80, reason: "fit" })).toEqual({
      id: 42, relevant: true, score: 80, reason: "fit",
    });
  });

  it('treats relevant: "false" as rejected (not truthy)', () => {
    expect(normalizeVerdict({ id: 1, relevant: "false", score: 10, reason: "" })?.relevant).toBe(false);
  });

  it("clamps and defaults the score", () => {
    expect(normalizeVerdict({ id: 1, relevant: true, score: 500 })?.score).toBe(100);
    expect(normalizeVerdict({ id: 1, relevant: true })?.score).toBe(50);
    expect(normalizeVerdict({ id: 1, relevant: false, score: "n/a" })?.score).toBe(0);
  });

  it("rejects unusable entries", () => {
    expect(normalizeVerdict(null)).toBeNull();
    expect(normalizeVerdict("x")).toBeNull();
    expect(normalizeVerdict({ id: "abc", relevant: true })).toBeNull();
    expect(normalizeVerdict({ id: -3, relevant: true })).toBeNull();
  });
});
