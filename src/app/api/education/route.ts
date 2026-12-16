import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { education } from "@/lib/schema";
import { eq, asc } from "drizzle-orm";
import { parseBody, zDateString } from "@/lib/validate";

const toDateOnly = (v: string | null | undefined) =>
  !v ? null : new Date(v).toISOString().slice(0, 10);

const CreateEducationSchema = z.object({
  institution: z.string().trim().min(1, "Institution required").max(200),
  degree: z.string().trim().min(1, "Degree required").max(200),
  fieldOfStudy: z.string().trim().max(200).nullable().optional(),
  startDate: zDateString,
  endDate: zDateString,
  description: z.string().max(20000).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select()
    .from(education)
    .where(eq(education.userId, auth.userId))
    .orderBy(asc(education.sortOrder));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreateEducationSchema);
  if ("error" in parsed) return parsed.error;
  const { institution, degree, fieldOfStudy, startDate, endDate, description } = parsed.data;

  const result = await db.insert(education).values({
    userId: auth.userId,
    institution,
    degree,
    fieldOfStudy: fieldOfStudy || null,
    // DATE columns: "YYYY-MM-DD" strings go straight to the driver (as before)
    startDate: toDateOnly(startDate) as unknown as Date | null,
    endDate: toDateOnly(endDate) as unknown as Date | null,
    description: description || null,
  });
  const insertId = Number(result[0].insertId);

  return NextResponse.json({ id: insertId }, { status: 201 });
}
