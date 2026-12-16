import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { workExperience } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { parseBody, parseId, zDateString, zBool } from "@/lib/validate";

const toDateOnly = (v: string | null | undefined) =>
  v === undefined ? undefined : !v ? null : new Date(v).toISOString().slice(0, 10);

const UpdateExperienceSchema = z.object({
  company: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  location: z.string().trim().max(200).nullable(),
  startDate: zDateString,
  endDate: zDateString,
  isCurrent: zBool,
  description: z.string().max(20000).nullable(),
  achievements: z.array(z.string().max(2000)).max(50),
  technologies: z.array(z.string().max(100)).max(100),
  sortOrder: z.coerce.number().int().min(0).max(100000),
}).partial();

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Experience not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateExperienceSchema);
  if ("error" in parsed) return parsed.error;
  const d = parsed.data;
  const startDate = toDateOnly(d.startDate);
  const endDate = toDateOnly(d.endDate);

  // Build the update from validated fields only
  const update: Record<string, unknown> = {};
  if (d.company !== undefined) update.company = d.company;
  if (d.title !== undefined) update.title = d.title;
  if (d.location !== undefined) update.location = d.location || null;
  if (startDate !== undefined) {
    if (!startDate) return NextResponse.json({ error: "Start date required" }, { status: 400 });
    update.startDate = startDate;
  }
  if (d.description !== undefined) update.description = d.description || null;
  if (d.achievements !== undefined) update.achievements = d.achievements;
  if (d.technologies !== undefined) update.technologies = d.technologies;
  if (d.sortOrder !== undefined) update.sortOrder = d.sortOrder;
  // Same current/end-date rules as before: current → no end date; an end date → not current
  if (d.isCurrent !== undefined || endDate !== undefined) {
    update.endDate = d.isCurrent ? null : (endDate ?? null);
    update.isCurrent = endDate ? false : (d.isCurrent || false);
  }
  if (Object.keys(update).length === 0) return NextResponse.json({ success: true });

  await db
    .update(workExperience)
    .set(update as Partial<typeof workExperience.$inferInsert>)
    .where(and(eq(workExperience.id, id), eq(workExperience.userId, auth.userId)));

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Experience not found" }, { status: 404 });

  await db
    .delete(workExperience)
    .where(and(eq(workExperience.id, id), eq(workExperience.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
