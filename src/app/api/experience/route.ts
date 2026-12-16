import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { workExperience } from "@/lib/schema";
import { eq, asc } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";
import { checkProfileSimilarity } from "@/lib/profile-similarity";
import { parseBody, zDateString, zBool } from "@/lib/validate";

/** "" / null → null; valid date → "YYYY-MM-DD" (DATE column; server runs in UTC) */
const toDateOnly = (v: string | null | undefined) =>
  v === undefined ? undefined : !v ? null : new Date(v).toISOString().slice(0, 10);

const CreateExperienceSchema = z.object({
  company: z.string().trim().min(1, "Company required").max(200),
  title: z.string().trim().min(1, "Title required").max(200),
  location: z.string().trim().max(200).nullable().optional(),
  startDate: zDateString,
  endDate: zDateString,
  isCurrent: zBool.optional(),
  description: z.string().max(20000).nullable().optional(),
  achievements: z.array(z.string().max(2000)).max(50).optional(),
  technologies: z.array(z.string().max(100)).max(100).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select()
    .from(workExperience)
    .where(eq(workExperience.userId, auth.userId))
    .orderBy(asc(workExperience.sortOrder));

  const parsed = result.map((r) => ({
    ...r,
    achievements: parseJson(r.achievements, []),
    technologies: parseJson(r.technologies, []),
  }));

  return NextResponse.json(parsed);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreateExperienceSchema);
  if ("error" in parsed) return parsed.error;
  const { company, title, location, isCurrent, description, achievements, technologies } = parsed.data;
  const startDate = toDateOnly(parsed.data.startDate);
  const endDate = toDateOnly(parsed.data.endDate);

  if (!startDate) {
    return NextResponse.json({ error: "Company, title, and start date required" }, { status: 400 });
  }

  const result = await db.insert(workExperience).values({
    userId: auth.userId,
    company,
    title,
    location: location || null,
    // DATE columns: pass "YYYY-MM-DD" strings straight to the driver (as before)
    startDate: startDate as unknown as Date,
    endDate: (isCurrent ? null : endDate ?? null) as unknown as Date | null,
    isCurrent: endDate ? false : (isCurrent || false),
    description: description || null,
    achievements: achievements || [],
    technologies: technologies || [],
  });
  const insertId = Number(result[0].insertId);

  // Run profile similarity check in background
  checkProfileSimilarity(auth.userId).catch((err) =>
    console.error("Profile similarity check error:", err)
  );

  return NextResponse.json({ id: insertId }, { status: 201 });
}
