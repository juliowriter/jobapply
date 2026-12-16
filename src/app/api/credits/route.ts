import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users, creditTransactions, creditPlans } from "@/lib/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const [user] = await db
    .select({ credits: users.credits, isAdmin: users.isAdmin })
    .from(users)
    .where(eq(users.id, auth.userId))
    .limit(1);

  const transactions = await db
    .select()
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, auth.userId))
    .orderBy(desc(creditTransactions.createdAt))
    .limit(50);

  const plans = await db
    .select()
    .from(creditPlans)
    .where(eq(creditPlans.isActive, true))
    .orderBy(creditPlans.sortOrder);

  return NextResponse.json({
    balance: user?.credits ?? 0,
    isAdmin: user?.isAdmin ?? false,
    transactions,
    plans,
  });
}
