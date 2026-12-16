import { describe, it, expect } from "vitest";
import { sanitizeJobHtml, sanitizeDocumentBody } from "@/lib/sanitize";
import { buildSafeDocumentHtml } from "@/lib/document-html";

describe("sanitizeJobHtml", () => {
  it("strips scripts, handlers and javascript: links", () => {
    const out = sanitizeJobHtml(
      `<p onclick="x()">Hi</p><img src=x onerror=alert(1)><script>alert(2)</script>` +
        `<a href="javascript:alert(3)">bad</a><iframe src="https://evil"></iframe><a href="https://ok.example">ok</a>`,
    );
    expect(out).not.toMatch(/script|onerror|onclick|javascript:|iframe|<img/i);
    expect(out).toContain('href="https://ok.example"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain("noopener");
  });

  it("keeps normal formatting", () => {
    expect(sanitizeJobHtml("<h2>Role</h2><ul><li><strong>Go</strong></li></ul>")).toBe(
      "<h2>Role</h2><ul><li><strong>Go</strong></li></ul>",
    );
  });
});

describe("sanitizeDocumentBody", () => {
  it("removes anything that could make Chromium fetch a URL", () => {
    const out = sanitizeDocumentBody(
      `<p style="background:url(http://127.0.0.1/x);text-align:center">x</p>` +
        `<iframe src="http://127.0.0.1:3010"></iframe><img src="http://169.254.169.254"><link rel=stylesheet href="http://x">` +
        `<style>@import url(http://x)</style><a href="http://x">link</a>`,
    );
    expect(out).not.toMatch(/url\(|iframe|<img|<link|<style|@import|href=/i);
    expect(out).toContain('style="text-align:center"');
  });
});

describe("buildSafeDocumentHtml", () => {
  it("replaces any client-supplied <head> with server CSS", () => {
    const out = buildSafeDocumentHtml(
      `<html><head><style>body{background:url(http://evil)}</style></head><body><h1>Name</h1></body></html>`,
      "resume",
    );
    expect(out).not.toContain("http://evil");
    expect(out).toContain("<h1>Name</h1>");
    expect(out.startsWith("<!DOCTYPE html>")).toBe(true);
  });
});
