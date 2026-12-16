import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { education } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { parseBody, parseId, zDateString } from "@/lib/validate";

const toDateOnly = (v: string | null | undefined) =>
  v === undefined ? undefined : !v ? null : new Date(v).toISOString().slice(0, 10);

const UpdateEducationSchema = z.object({
  institution: z.string().trim().min(1).max(200),
  degree: z.string().trim().min(1).max(200),
  fieldOfStudy: z.string().trim().max(200).nullable(),
  startDate: zDateString,
  endDate: zDateString,
  description: z.string().max(20000).nullable(),
  sortOrder: z.coerce.number().int().min(0).max(100000),
}).partial();

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Education not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateEducationSchema);
  if ("error" in parsed) return parsed.error;
  const d = parsed.data;

  const update: Record<string, unknown> = {};
  if (d.institution !== undefined) update.institution = d.institution;
  if (d.degree !== undefined) update.degree = d.degree;
  if (d.fieldOfStudy !== undefined) update.fieldOfStudy = d.fieldOfStudy || null;
  if (d.startDate !== undefined) update.startDate = toDateOnly(d.startDate);
  if (d.endDate !== undefined) update.endDate = toDateOnly(d.endDate);
  if (d.description !== undefined) update.description = d.description || null;
  if (d.sortOrder !== undefined) update.sortOrder = d.sortOrder;
  if (Object.keys(update).length === 0) return NextResponse.json({ success: true });

  await db
    .update(education)
    .set(update as Partial<typeof education.$inferInsert>)
    .where(and(eq(education.id, id), eq(education.userId, auth.userId)));

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Education not found" }, { status: 404 });

  await db
    .delete(education)
    .where(and(eq(education.id, id), eq(education.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
