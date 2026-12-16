import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { creditPlans } from "@/lib/schema";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { parseBody } from "@/lib/validate";

// Stripe minimum charge is $0.50
const CreatePlanSchema = z.object({
  name: z.string().trim().min(1, "name required").max(100),
  credits: z.coerce.number().int().positive().max(1_000_000),
  priceCents: z.coerce.number().int().min(50).max(10_000_000),
  sortOrder: z.coerce.number().int().min(0).max(100000).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const plans = await db.select().from(creditPlans).orderBy(asc(creditPlans.sortOrder));
  return NextResponse.json(plans);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreatePlanSchema);
  if ("error" in parsed) return parsed.error;
  const { name, credits, priceCents, sortOrder } = parsed.data;

  const result = await db.insert(creditPlans).values({
    name,
    credits,
    priceCents,
    sortOrder: sortOrder || 0,
  });

  return NextResponse.json({ id: Number(result[0].insertId) }, { status: 201 });
}
