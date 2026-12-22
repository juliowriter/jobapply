import { readCache, writeCache } from "@/lib/source-cache";

/** Thrown when a source is skipped to protect its monthly quota. */
export class SourcePausedError extends Error {}

export interface Quota {
  limit: number;
  remaining: number;
  /** When the quota renews (ms since epoch) */
  resetsAt: number;
}

const PERIOD_MS = 30 * 86_400_000;
/** Requests that may be spent ahead of an even monthly pace */
const BURST = 40;

/** Spread what is left over the days left, while allowing busy days. */
export function mayRequest(quota: Quota | null, now = Date.now()): boolean {
  if (!quota || quota.resetsAt <= now) return true;
  const timeLeft = Math.min(1, (quota.resetsAt - now) / PERIOD_MS);
  return quota.remaining > 0 && quota.remaining > quota.limit * timeLeft - BURST;
}

/** Read RapidAPI's quota headers; null when they are missing. */
export function parseQuota(headers: Headers, now = Date.now()): Quota | null {
  const read = (name: string) => {
    const value = headers.get(`x-ratelimit-requests-${name}`);
    return value !== null && /^\d+$/.test(value) ? Number(value) : null;
  };
  const [limit, remaining, reset] = [read("limit"), read("remaining"), read("reset")];
  return limit === null || remaining === null || reset === null
    ? null
    : { limit, remaining, resetsAt: now + reset * 1000 };
}

export const loadQuota = (source: string) => readCache<Quota>(`quota:${source}`);

export async function saveQuota(source: string, quota: Quota): Promise<void> {
  await writeCache(`quota:${source}`, quota, Math.max(1000, quota.resetsAt - Date.now()));
}
