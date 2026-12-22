import { db, pool } from "@/lib/db";
import { users, creditRates, searchCreditTiers } from "@/lib/schema";
import { eq, asc } from "drizzle-orm";

const FREE_SIGNUP_CREDITS = 25;
const REFERRED_SIGNUP_CREDITS = 50;
const REFERRAL_BONUS = 50;
const REFERRAL_BONUS_THRESHOLD = 250; // After this many referral credits, new bonuses are pending
const REFERRAL_PENDING_HOURS = 48;

// Fallback defaults (used if DB has no rows)
const DEFAULT_COSTS: Record<string, number> = {
  resume: 5,
  cover_letter: 3,
  job_search: 5,
  resume_import: 3,
  url_import: 2,
  improve_document: 2,
};

const DEFAULT_TIERS = [
  { minJobs: 0, maxJobs: 2, credits: 0 },
  { minJobs: 3, maxJobs: 5, credits: 1 },
  { minJobs: 6, maxJobs: 10, credits: 2 },
  { minJobs: 11, maxJobs: 20, credits: 3 },
  { minJobs: 21, maxJobs: 50, credits: 4 },
  { minJobs: 51, maxJobs: null as number | null, credits: 5 },
];

// In-memory cache with TTL
let cachedRates: Record<string, number> | null = null;
let cachedTiers: { minJobs: number; maxJobs: number | null; credits: number }[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 60_000; // 60 seconds

async function loadRates(): Promise<Record<string, number>> {
  if (cachedRates && Date.now() - cacheTimestamp < CACHE_TTL) {
    return cachedRates;
  }
  try {
    const rows = await db.select().from(creditRates);
    if (rows.length === 0) return DEFAULT_COSTS;
    const rates: Record<string, number> = {};
    for (const row of rows) {
      rates[row.rateKey] = row.credits;
    }
    cachedRates = rates;
    cacheTimestamp = Date.now();
    return rates;
  } catch {
    return DEFAULT_COSTS;
  }
}

async function loadTiers(): Promise<{ minJobs: number; maxJobs: number | null; credits: number }[]> {
  if (cachedTiers && Date.now() - cacheTimestamp < CACHE_TTL) {
    return cachedTiers;
  }
  try {
    const rows = await db.select().from(searchCreditTiers).orderBy(asc(searchCreditTiers.sortOrder));
    if (rows.length === 0) return DEFAULT_TIERS;
    cachedTiers = rows.map((r) => ({ minJobs: r.minJobs, maxJobs: r.maxJobs, credits: r.credits }));
    cacheTimestamp = Date.now();
    return cachedTiers;
  } catch {
    return DEFAULT_TIERS;
  }
}

/**
 * Get the credit cost for a service by key.
 */
export async function getCreditCost(key: string): Promise<number> {
  const rates = await loadRates();
  return rates[key] ?? DEFAULT_COSTS[key] ?? 0;
}

/**
 * Invalidate the in-memory cache (call after admin updates rates).
 */
export function invalidateRatesCache(): void {
  cachedRates = null;
  cachedTiers = null;
  cacheTimestamp = 0;
}

export interface DeductResult {
  success: boolean;
  balanceAfter?: number;
  error?: string;
}

/**
 * Atomically deduct credits. Uses SQL WHERE credits >= amount to prevent race conditions.
 */
export async function deductCredits(
  userId: number,
  amount: number,
  description: string
): Promise<DeductResult> {
  // A free action changes no row, which must not read as "insufficient credits"
  if (amount <= 0) return { success: true };

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [result] = await connection.execute(
      `UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?`,
      [amount, userId, amount]
    );

    const updateResult = result as { affectedRows: number };
    if (updateResult.affectedRows === 0) {
      await connection.rollback();
      return { success: false, error: "Insufficient credits" };
    }

    const [rows] = await connection.execute(
      `SELECT credits FROM users WHERE id = ?`,
      [userId]
    );
    const balanceAfter = (rows as { credits: number }[])[0].credits;

    await connection.execute(
      `INSERT INTO credit_transactions (user_id, amount, type, description, balance_after)
       VALUES (?, ?, 'usage', ?, ?)`,
      [userId, -amount, description, balanceAfter]
    );

    await connection.commit();
    return { success: true, balanceAfter };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Add credits to a user account. Idempotent for Stripe sessions.
 */
export async function addCredits(
  userId: number,
  amount: number,
  type: "purchase" | "refund" | "admin_adjustment" | "signup_bonus" | "referral_bonus",
  description: string,
  stripeSessionId?: string
): Promise<{ balanceAfter: number }> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Idempotency check for Stripe purchases
    if (stripeSessionId) {
      const [existing] = await connection.execute(
        `SELECT id FROM credit_transactions WHERE stripe_session_id = ? LIMIT 1`,
        [stripeSessionId]
      );
      if ((existing as { id: number }[]).length > 0) {
        await connection.rollback();
        const [rows] = await connection.execute(
          `SELECT credits FROM users WHERE id = ?`,
          [userId]
        );
        return { balanceAfter: (rows as { credits: number }[])[0].credits };
      }
    }

    await connection.execute(
      `UPDATE users SET credits = credits + ? WHERE id = ?`,
      [amount, userId]
    );

    const [rows] = await connection.execute(
      `SELECT credits FROM users WHERE id = ?`,
      [userId]
    );
    const balanceAfter = (rows as { credits: number }[])[0].credits;

    await connection.execute(
      `INSERT INTO credit_transactions (user_id, amount, type, description, balance_after, stripe_session_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, amount, type, description, balanceAfter, stripeSessionId || null]
    );

    await connection.commit();
    return { balanceAfter };
  } catch (err) {
    await connection.rollback();
    // Concurrent delivery of the same Stripe session: the UNIQUE index on
    // stripe_session_id rejected the second insert and the rollback undid
    // its balance change. Treat it as already processed.
    if (stripeSessionId && (err as { code?: string })?.code === "ER_DUP_ENTRY") {
      const [rows] = await pool.execute(`SELECT credits FROM users WHERE id = ?`, [userId]);
      return { balanceAfter: (rows as { credits: number }[])[0]?.credits ?? 0 };
    }
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Check if user has sufficient credits. Admin always returns sufficient.
 * Also checks if the user account is blocked.
 */
export async function checkCredits(
  userId: number,
  requiredAmount: number
): Promise<{ sufficient: boolean; currentBalance: number; isAdmin: boolean; blocked?: boolean; blockReason?: string | null }> {
  const [user] = await db
    .select({ credits: users.credits, isAdmin: users.isAdmin, blockedAt: users.blockedAt, blockReason: users.blockReason })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) throw new Error("User not found");

  if (user.blockedAt) {
    return {
      sufficient: false,
      currentBalance: user.credits,
      isAdmin: false,
      blocked: true,
      blockReason: user.blockReason,
    };
  }

  return {
    sufficient: user.isAdmin || user.credits >= requiredAmount,
    currentBalance: user.credits,
    isAdmin: user.isAdmin,
  };
}

/**
 * Calculate search credit cost based on number of new jobs found.
 */
export async function getSearchCreditCost(totalNew: number): Promise<number> {
  const tiers = await loadTiers();
  for (const tier of tiers) {
    if (totalNew >= tier.minJobs && (tier.maxJobs === null || totalNew <= tier.maxJobs)) {
      return tier.credits;
    }
  }
  // Fallback: return last tier's credits (highest)
  return tiers.length > 0 ? tiers[tiers.length - 1].credits : 5;
}

/**
 * Grant signup bonus credits to a new user. Referred users get double.
 */
/** True if the user already received a welcome bonus (e.g. re-verifying after an email change). */
export async function hasReceivedSignupBonus(userId: number): Promise<boolean> {
  const [rows] = await pool.execute(
    `SELECT 1 FROM credit_transactions WHERE user_id = ? AND type = 'signup_bonus' LIMIT 1`,
    [userId]
  );
  return (rows as unknown[]).length > 0;
}

export async function grantSignupBonus(userId: number, isReferred = false): Promise<void> {
  const amount = isReferred ? REFERRED_SIGNUP_CREDITS : FREE_SIGNUP_CREDITS;
  const desc = isReferred
    ? `Welcome bonus: ${amount} free credits (referral)`
    : `Welcome bonus: ${amount} free credits`;
  await addCredits(userId, amount, "signup_bonus", desc);
}

/**
 * Grant referral bonus credits to the referring user.
 * If they've earned >= REFERRAL_BONUS_THRESHOLD in referral bonuses,
 * the credits are made pending for 48h before becoming available.
 */
export async function grantReferralBonus(referrerId: number, newUserName: string): Promise<void> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Lock the referrer row so concurrent signups are serialized: each one
    // sees the previous grants when checking the pending threshold
    const [userRows] = await connection.execute(
      `SELECT credits FROM users WHERE id = ? FOR UPDATE`,
      [referrerId]
    );
    const referrer = (userRows as { credits: number }[])[0];
    if (!referrer) {
      await connection.rollback();
      return;
    }

    const [totalRows] = await connection.execute(
      `SELECT COALESCE(SUM(amount), 0) as total FROM credit_transactions
       WHERE user_id = ? AND type = 'referral_bonus'`,
      [referrerId]
    );
    const totalEarned = Number((totalRows as { total: number }[])[0].total);

    if (totalEarned >= REFERRAL_BONUS_THRESHOLD) {
      // Credits go pending — don't add to balance yet
      const pendingUntil = new Date(Date.now() + REFERRAL_PENDING_HOURS * 60 * 60 * 1000);
      await connection.execute(
        `INSERT INTO credit_transactions (user_id, amount, type, description, balance_after, pending_until)
         VALUES (?, ?, 'referral_bonus', ?, ?, ?)`,
        [referrerId, REFERRAL_BONUS, `Referral bonus: ${newUserName} signed up (pending)`, referrer.credits, pendingUntil]
      );
    } else {
      await connection.execute(
        `UPDATE users SET credits = credits + ? WHERE id = ?`,
        [REFERRAL_BONUS, referrerId]
      );
      await connection.execute(
        `INSERT INTO credit_transactions (user_id, amount, type, description, balance_after)
         VALUES (?, ?, 'referral_bonus', ?, ?)`,
        [referrerId, REFERRAL_BONUS, `Referral bonus: ${newUserName} signed up`, referrer.credits + REFERRAL_BONUS]
      );
    }

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Release pending credits that have passed their pending_until date.
 * Called on login/auth check to make pending credits available.
 */
export async function releasePendingCredits(userId: number): Promise<number> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Find pending transactions ready to release
    const [pendingRows] = await connection.execute(
      `SELECT id, amount FROM credit_transactions
       WHERE user_id = ? AND pending_until IS NOT NULL AND pending_until <= NOW()
       FOR UPDATE`,
      [userId]
    );
    const pending = pendingRows as { id: number; amount: number }[];

    if (pending.length === 0) {
      await connection.commit();
      return 0;
    }

    let totalReleased = 0;
    for (const tx of pending) {
      totalReleased += tx.amount;
    }

    // Add credits to user balance
    await connection.execute(
      `UPDATE users SET credits = credits + ? WHERE id = ?`,
      [totalReleased, userId]
    );

    // Clear pending_until to mark as released
    const ids = pending.map((p) => p.id);
    await connection.execute(
      `UPDATE credit_transactions SET pending_until = NULL, description = REPLACE(description, ' (pending)', '')
       WHERE id IN (${ids.map(() => "?").join(",")})`,
      ids
    );

    // Update balance_after for these transactions
    const [rows] = await connection.execute(
      `SELECT credits FROM users WHERE id = ?`,
      [userId]
    );
    const newBalance = (rows as { credits: number }[])[0].credits;
    await connection.execute(
      `UPDATE credit_transactions SET balance_after = ?
       WHERE id IN (${ids.map(() => "?").join(",")})`,
      [newBalance, ...ids]
    );

    await connection.commit();
    return totalReleased;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}
