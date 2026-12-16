import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, pool } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  // Get user's referral code, generate if missing
  const [user] = await db
    .select({ referralCode: users.referralCode })
    .from(users)
    .where(eq(users.id, auth.userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  let referralCode = user.referralCode;
  if (!referralCode) {
    referralCode = crypto.randomBytes(4).toString("hex");
    await db
      .update(users)
      .set({ referralCode })
      .where(eq(users.id, auth.userId));
  }

  // Get referred users
  const referrals = await db
    .select({
      id: users.id,
      name: users.name,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.referredById, auth.userId));

  // Get total credits earned from referrals
  const connection = await pool.getConnection();
  let totalCreditsEarned = 0;
  try {
    const [rows] = await connection.execute(
      `SELECT COALESCE(SUM(amount), 0) as total FROM credit_transactions WHERE user_id = ? AND type = 'referral_bonus'`,
      [auth.userId]
    );
    totalCreditsEarned = Number((rows as { total: number }[])[0].total);
  } finally {
    connection.release();
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://jobapply.tayon.ai";
  const referralLink = `${baseUrl}/ref/${referralCode}`;

  return NextResponse.json({
    referralCode,
    referralLink,
    totalReferred: referrals.length,
    totalCreditsEarned,
    referrals: referrals.map((r) => ({
      name: r.name,
      createdAt: r.createdAt,
      creditsEarned: 50,
    })),
  });
}
