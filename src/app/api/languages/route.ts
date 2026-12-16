import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { languages } from "@/lib/schema";
import { eq, asc } from "drizzle-orm";
import { z } from "zod";
import { parseBody } from "@/lib/validate";

const VALID_PROFICIENCIES = ["native", "fluent", "advanced", "regular", "basic"] as const;

const CreateLanguageSchema = z.object({
  name: z.string().trim().min(1, "Name required").max(100),
  // Unknown levels fall back to "fluent" (previous behavior)
  proficiency: z.enum(VALID_PROFICIENCIES).optional().catch("fluent"),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select()
    .from(languages)
    .where(eq(languages.userId, auth.userId))
    .orderBy(asc(languages.sortOrder));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreateLanguageSchema);
  if ("error" in parsed) return parsed.error;
  const { name, proficiency } = parsed.data;

  const result = await db.insert(languages).values({
    userId: auth.userId,
    name,
    proficiency: proficiency || "fluent",
  });
  const insertId = Number(result[0].insertId);

  return NextResponse.json({ id: insertId }, { status: 201 });
}
