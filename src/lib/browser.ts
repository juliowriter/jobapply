/**
 * Shared Chromium launcher with a concurrency cap.
 *
 * Every Puppeteer use (URL import, JSearch description fallback, PDF export)
 * launches its own short-lived Chromium. Without a cap, a burst of requests
 * can start many browsers at once and exhaust memory in the single PM2
 * process. withBrowser() queues callers beyond MAX_CONCURRENT_BROWSERS and
 * always closes the browser.
 */

const MAX_CONCURRENT_BROWSERS = 2;
const QUEUE_TIMEOUT_MS = 60_000;

let active = 0;
const waiters: Array<() => void> = [];

async function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT_BROWSERS) {
    active++;
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const onRelease = () => {
      clearTimeout(timer);
      active++;
      resolve();
    };
    const timer = setTimeout(() => {
      const idx = waiters.indexOf(onRelease);
      if (idx !== -1) waiters.splice(idx, 1);
      reject(new Error("Server is busy, please try again in a moment."));
    }, QUEUE_TIMEOUT_MS);
    waiters.push(onRelease);
  });
}

function release(): void {
  active--;
  const next = waiters.shift();
  if (next) next();
}

export const CHROMIUM_PATH = process.env.PUPPETEER_EXECUTABLE_PATH || "/usr/bin/chromium-browser";

type Launcher = { launch(opts: Record<string, unknown>): Promise<{ close(): Promise<void> }> };

export async function withBrowser<B extends { close(): Promise<void> }, T>(
  launcher: Launcher,
  args: string[],
  fn: (browser: B) => Promise<T>,
): Promise<T> {
  await acquire();
  try {
    const browser = (await launcher.launch({
      executablePath: CHROMIUM_PATH,
      headless: true,
      args,
    })) as B;
    try {
      return await fn(browser);
    } finally {
      await browser.close().catch(() => {});
    }
  } finally {
    release();
  }
}
