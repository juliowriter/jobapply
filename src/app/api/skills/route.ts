import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { skills } from "@/lib/schema";
import { eq, asc } from "drizzle-orm";
import { parseBody, zBool } from "@/lib/validate";

const SKILL_CATEGORIES = ["language", "framework", "database", "devops", "cloud", "methodology", "tool", "soft_skill", "other"] as const;
const SKILL_PROFICIENCIES = ["beginner", "intermediate", "advanced", "expert"] as const;

/** yearsUsed: UI sends a number or null; accept "" / numeric strings too. */
const zYears = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined) return undefined;
    if (v === null || v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 80) {
      ctx.addIssue({ code: "custom", message: "must be a whole number between 0 and 80" });
      return z.NEVER;
    }
    return n;
  });

const CreateSkillSchema = z.object({
  name: z.string().trim().min(1, "Name required").max(100),
  category: z.enum(SKILL_CATEGORIES).optional().catch("other"),
  proficiency: z.enum(SKILL_PROFICIENCIES).optional().catch("advanced"),
  yearsUsed: zYears,
  isPrimary: zBool.optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select()
    .from(skills)
    .where(eq(skills.userId, auth.userId))
    .orderBy(asc(skills.sortOrder));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreateSkillSchema);
  if ("error" in parsed) return parsed.error;
  const { name, category, proficiency, yearsUsed, isPrimary } = parsed.data;

  const result = await db.insert(skills).values({
    userId: auth.userId,
    name,
    category: category || "other",
    proficiency: proficiency || "advanced",
    yearsUsed: yearsUsed ?? null,
    isPrimary: isPrimary || false,
  });
  const insertId = Number(result[0].insertId);

  return NextResponse.json({ id: insertId }, { status: 201 });
}
