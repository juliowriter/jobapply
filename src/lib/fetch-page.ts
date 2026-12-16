import { withBrowser } from "@/lib/browser";
import { assertPublicHttpUrl, createBrowserRequestGuard, safeFetch, UnsafeUrlError } from "@/lib/safe-url";
/**
 * Fetches a web page's text content. Tries simple fetch first,
 * falls back to Puppeteer/Chromium with stealth plugin for bot-protected or JS-rendered sites.
 */

import { decodeHtmlEntities } from "@/lib/html-entities";

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

const CHALLENGE_MARKERS = [
  "just a moment",
  "verification required",
  "enable javascript",
  "cf-browser-verification",
  "checking your browser",
  "cloudflare",
  "ray id",
];

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<\/h[1-6]>/gi, "\n\n")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<\/tr>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n /g, "\n")
    .replace(/ \n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Detect LinkedIn page scrapes and extract just the job description,
 * stripping navigation, sign-in forms, similar jobs, and footer.
 */
export function cleanLinkedInContent(text: string): string {
  // Detect LinkedIn page content
  if (!text.includes("LinkedIn") ||
      (!text.includes("Sign in") && !text.includes("Join now"))) {
    return text;
  }

  // Find "Report this job" — everything before is header/nav chrome
  const reportIdx = text.indexOf("Report this job");
  if (reportIdx < 0) return text;

  let cleaned = text.substring(reportIdx + "Report this job".length).trim();

  // Skip consecutive chrome blocks (sign-in forms, AI assessment, etc.)
  // Each block ends with "Cookie Policy" — keep skipping while it appears near the start
  while (true) {
    const cpIdx = cleaned.indexOf("Cookie Policy");
    if (cpIdx >= 0 && cpIdx < 500) {
      const dotAfter = cleaned.indexOf(".", cpIdx + 13);
      if (dotAfter >= 0) {
        cleaned = cleaned.substring(dotAfter + 1).trim();
        continue;
      }
    }
    break;
  }

  // Strip "Job Description " prefix
  if (cleaned.startsWith("Job Description ")) {
    cleaned = cleaned.substring("Job Description ".length).trim();
  }

  // Strip end: "Show more Show less" and everything after
  for (const marker of ["Show more Show less", "Seniority level", "Similar jobs"]) {
    const idx = cleaned.indexOf(marker);
    if (idx > 0) {
      cleaned = cleaned.substring(0, idx).trim();
      break;
    }
  }

  // Only use cleaned version if we extracted enough content
  return cleaned.length >= 100 ? cleaned : text;
}

export function looksLikeChallenge(text: string): boolean {
  const lower = text.toLowerCase();
  const matches = CHALLENGE_MARKERS.filter((m) => lower.includes(m));
  // Need at least 2 markers to avoid false positives (e.g., a job posting mentioning "cloudflare")
  return matches.length >= 2;
}

export async function fetchPageContent(url: string, maxLength = 15000): Promise<string> {
  // SSRF guard: reject non-http(s) schemes and private/internal addresses up front.
  // Throws UnsafeUrlError, which callers surface as a user-facing error.
  await assertPublicHttpUrl(url);

  // Try simple fetch first (fast, low resource); every redirect hop is re-validated
  try {
    const res = await safeFetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (res.ok) {
      const html = await res.text();
      const text = stripHtml(html).slice(0, maxLength);
      if (text.length >= 100 && !looksLikeChallenge(text)) return text;
    }
  } catch (err) {
    if (err instanceof UnsafeUrlError) throw err;
    // Fall through to Puppeteer
  }

  // Fallback: use Puppeteer with stealth plugin for bot-protected pages
  /* eslint-disable @typescript-eslint/no-require-imports */
  const puppeteer = require("puppeteer-extra");
  const StealthPlugin = require("puppeteer-extra-plugin-stealth");
  /* eslint-enable @typescript-eslint/no-require-imports */

  // Only add plugin once (puppeteer-extra deduplicates but logs warnings)
  if (!puppeteer._hasStealthPlugin) {
    puppeteer.use(StealthPlugin());
    puppeteer._hasStealthPlugin = true;
  }

  type BrowserLike = { close(): Promise<void>; newPage(): Promise<any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  return withBrowser<BrowserLike, string>(
    puppeteer,
    [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-gpu",
      "--disable-blink-features=AutomationControlled",
      "--window-size=1920,1080",
    ],
    async (browser) => {
      const page = await browser.newPage();
      await page.setViewport({ width: 1920, height: 1080 });
      await page.setUserAgent(USER_AGENT);

      // Block any request (navigation, redirect, subresource, file://) that
      // targets a non-public address
      const isAllowed = createBrowserRequestGuard();
      await page.setRequestInterception(true);
      page.on("request", (request: { url(): string; abort(reason?: string): Promise<void>; continue(): Promise<void>; isInterceptResolutionHandled?(): boolean }) => {
        if (request.isInterceptResolutionHandled?.()) return;
        isAllowed(request.url())
          .then((ok) => (ok ? request.continue() : request.abort("blockedbyclient")))
          .catch(() => request.abort("blockedbyclient").catch(() => {}));
      });

      await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });

      let html = await page.content();
      let text = stripHtml(html);

      // If we got a challenge page, wait for JS to resolve it
      if (looksLikeChallenge(text)) {
        await new Promise((r) => setTimeout(r, 8000));
        html = await page.content();
        text = stripHtml(html);
      }

      if (looksLikeChallenge(text)) {
        throw new Error("Page is behind bot protection and could not be accessed.");
      }

      return text.slice(0, maxLength);
    },
  );
}
