import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { creditRates, searchCreditTiers } from "@/lib/schema";
import { eq, asc } from "drizzle-orm";
import { invalidateRatesCache } from "@/lib/credits";
import { z } from "zod";
import { parseBody, zId } from "@/lib/validate";

const zCount = z.coerce.number().min(0).max(1_000_000).transform(Math.round);

const UpdateRatesSchema = z.object({
  rates: z.array(z.object({ id: zId, credits: zCount })).max(100).optional(),
  tiers: z
    .array(z.object({
      id: zId,
      minJobs: zCount,
      maxJobs: zCount.nullable().optional(),
      credits: zCount,
    }))
    .max(100)
    .optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const rates = await db.select().from(creditRates).orderBy(asc(creditRates.sortOrder));
  const tiers = await db.select().from(searchCreditTiers).orderBy(asc(searchCreditTiers.sortOrder));

  return NextResponse.json({ rates, tiers });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, UpdateRatesSchema);
  if ("error" in parsed) return parsed.error;
  const { rates, tiers } = parsed.data;

  // Update service rates
  for (const rate of rates ?? []) {
    await db
      .update(creditRates)
      .set({ credits: rate.credits })
      .where(eq(creditRates.id, rate.id));
  }

  // Update search tiers
  for (const tier of tiers ?? []) {
    await db
      .update(searchCreditTiers)
      .set({
        minJobs: tier.minJobs,
        maxJobs: tier.maxJobs ?? null,
        credits: tier.credits,
      })
      .where(eq(searchCreditTiers.id, tier.id));
  }

  // Clear cache so new rates take effect
  invalidateRatesCache();

  return NextResponse.json({ success: true });
}
