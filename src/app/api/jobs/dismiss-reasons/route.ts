import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { jobListings } from "@/lib/schema";
import { eq, and, sql, desc } from "drizzle-orm";
import { z } from "zod";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const dismissed = await db
    .select({ dismissReason: jobListings.dismissReason })
    .from(jobListings)
    .where(
      and(
        eq(jobListings.userId, auth.userId),
        eq(jobListings.isHidden, true),
        sql`${jobListings.dismissReason} IS NOT NULL AND ${jobListings.dismissReason} != ''`
      )
    )
    .orderBy(desc(jobListings.discoveredAt))
    .limit(50);

  const seen = new Set<string>();
  const reasons: string[] = [];
  for (const d of dismissed) {
    const normalized = d.dismissReason!.toLowerCase().trim();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      reasons.push(d.dismissReason!);
    }
  }

  return NextResponse.json({ reasons });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  // Empty / missing body means "clear all" (UI sends {} for that)
  const raw = await req.json().catch(() => ({}));
  const parsed = z.object({ reason: z.string().max(2000).optional() }).safeParse(raw ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reason" }, { status: 400 });
  }
  const { reason } = parsed.data;

  if (reason) {
    // Clear a specific dismiss reason
    await db
      .update(jobListings)
      .set({ dismissReason: null })
      .where(
        and(
          eq(jobListings.userId, auth.userId),
          eq(jobListings.dismissReason, reason)
        )
      );
  } else {
    // Clear all dismiss reasons
    await db
      .update(jobListings)
      .set({ dismissReason: null })
      .where(
        and(
          eq(jobListings.userId, auth.userId),
          sql`${jobListings.dismissReason} IS NOT NULL AND ${jobListings.dismissReason} != ''`
        )
      );
  }

  return NextResponse.json({ success: true });
}
