import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { creditPlans } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { parseBody, parseId, zBool } from "@/lib/validate";

const UpdatePlanSchema = z.object({
  name: z.string().trim().min(1).max(100),
  credits: z.coerce.number().int().positive().max(1_000_000),
  priceCents: z.coerce.number().int().min(50).max(10_000_000),
  isActive: zBool,
  sortOrder: z.coerce.number().int().min(0).max(100000),
}).partial();

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const planId = parseId(params.id);
  if (!planId) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdatePlanSchema);
  if ("error" in parsed) return parsed.error;
  const updates = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v !== undefined)
  ) as Partial<typeof creditPlans.$inferInsert>;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  await db
    .update(creditPlans)
    .set(updates)
    .where(eq(creditPlans.id, planId));

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const planId = parseId(params.id);
  if (!planId) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  await db
    .update(creditPlans)
    .set({ isActive: false })
    .where(eq(creditPlans.id, planId));

  return NextResponse.json({ success: true });
}
