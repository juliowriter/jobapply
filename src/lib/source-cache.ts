import { createHash } from "crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { sourceCache } from "@/lib/schema";

/** Small shared cache in the database: survives deploys and is common to all users. */

const keyFor = (name: string) => createHash("sha256").update(name).digest("hex");

export async function readCache<T>(name: string): Promise<T | null> {
  const [row] = await db
    .select({ payload: sourceCache.payload })
    .from(sourceCache)
    .where(and(eq(sourceCache.cacheKey, keyFor(name)), gt(sourceCache.expiresAt, new Date())))
    .limit(1);
  return row ? (JSON.parse(row.payload) as T) : null;
}

/** Never throws: a cache that can't be written must not lose results already paid for. */
export async function writeCache(name: string, value: unknown, ttlMs: number): Promise<void> {
  try {
    const payload = JSON.stringify(value);
    const expiresAt = new Date(Date.now() + ttlMs);
    await db.insert(sourceCache).values({ cacheKey: keyFor(name), payload, expiresAt })
      .onDuplicateKeyUpdate({ set: { payload, expiresAt } });
    await db.delete(sourceCache).where(lt(sourceCache.expiresAt, new Date()));
  } catch (err) {
    console.error("Source cache write failed:", err);
  }
}
