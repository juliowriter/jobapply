import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db, pool } from "@/lib/db";
import { users } from "@/lib/schema";
import { desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const allUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      credits: users.credits,
      isAdmin: users.isAdmin,
      emailVerified: users.emailVerified,
      blockedAt: users.blockedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  // Get referral counts and fraud flag counts per user
  const connection = await pool.getConnection();
  try {
    const [referralRows] = await connection.execute(
      `SELECT user_id, SUM(amount) as total, COUNT(*) as count
       FROM credit_transactions WHERE type = 'referral_bonus' GROUP BY user_id`
    );
    const referralMap = new Map<number, { total: number; count: number }>();
    for (const row of referralRows as { user_id: number; total: number; count: number }[]) {
      referralMap.set(row.user_id, { total: row.total, count: row.count });
    }

    const [flagRows] = await connection.execute(
      `SELECT user_id, COUNT(*) as count FROM fraud_flags WHERE resolved = FALSE GROUP BY user_id`
    );
    const flagMap = new Map<number, number>();
    for (const row of flagRows as { user_id: number; count: number }[]) {
      flagMap.set(row.user_id, row.count);
    }

    const [pendingRows] = await connection.execute(
      `SELECT user_id, SUM(amount) as total FROM credit_transactions
       WHERE pending_until IS NOT NULL AND pending_until > NOW() GROUP BY user_id`
    );
    const pendingMap = new Map<number, number>();
    for (const row of pendingRows as { user_id: number; total: number }[]) {
      pendingMap.set(row.user_id, row.total);
    }

    const enriched = allUsers.map((u) => ({
      ...u,
      referralBonusTotal: referralMap.get(u.id)?.total || 0,
      referralCount: referralMap.get(u.id)?.count || 0,
      fraudFlagCount: flagMap.get(u.id) || 0,
      pendingCredits: pendingMap.get(u.id) || 0,
    }));

    return NextResponse.json(enriched);
  } finally {
    connection.release();
  }
}
