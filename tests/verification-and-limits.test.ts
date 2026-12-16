import { describe, it, expect } from "vitest";
import { generateVerificationCode, codesMatch } from "@/lib/verification";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";

describe("verification codes", () => {
  it("are always 6 digits", () => {
    for (let i = 0; i < 2000; i++) {
      expect(generateVerificationCode()).toMatch(/^[1-9]\d{5}$/);
    }
  });

  it("compare safely", () => {
    expect(codesMatch("123456", "123456")).toBe(true);
    expect(codesMatch("123456", "123457")).toBe(false);
    expect(codesMatch("123456", "12345")).toBe(false);
  });
});

describe("rateLimit", () => {
  it("allows up to the limit, then blocks", () => {
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 5; i++) expect(rateLimit(key, 5, 60_000).ok).toBe(true);
    const blocked = rateLimit(key, 5, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    resetRateLimit(key);
    expect(rateLimit(key, 5, 60_000).ok).toBe(true);
  });
});
