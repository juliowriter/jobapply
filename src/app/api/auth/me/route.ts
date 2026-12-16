import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { releasePendingCredits } from "@/lib/credits";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  // Release any pending referral credits that have passed their cooldown
  try {
    await releasePendingCredits(auth.userId);
  } catch (err) {
    console.error("Error releasing pending credits:", err);
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      isAdmin: users.isAdmin,
      credits: users.credits,
      currentTitle: users.currentTitle,
      onboardingCompleted: users.onboardingCompleted,
      tourCompleted: users.tourCompleted,
      referralCode: users.referralCode,
      blockedAt: users.blockedAt,
      blockReason: users.blockReason,
    })
    .from(users)
    .where(eq(users.id, auth.userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(user);
}
