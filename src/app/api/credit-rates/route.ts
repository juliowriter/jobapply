import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { creditRates, searchCreditTiers } from "@/lib/schema";
import { asc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const rates = await db
    .select({ rateKey: creditRates.rateKey, credits: creditRates.credits, label: creditRates.label })
    .from(creditRates)
    .orderBy(asc(creditRates.sortOrder));

  const tiers = await db
    .select({ minJobs: searchCreditTiers.minJobs, maxJobs: searchCreditTiers.maxJobs, credits: searchCreditTiers.credits })
    .from(searchCreditTiers)
    .orderBy(asc(searchCreditTiers.sortOrder));

  return NextResponse.json({ rates, tiers });
}
