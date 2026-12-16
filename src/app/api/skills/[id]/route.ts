import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { skills } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { parseBody, parseId, zBool } from "@/lib/validate";

const SKILL_CATEGORIES = ["language", "framework", "database", "devops", "cloud", "methodology", "tool", "soft_skill", "other"] as const;
const SKILL_PROFICIENCIES = ["beginner", "intermediate", "advanced", "expert"] as const;

const UpdateSkillSchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.enum(SKILL_CATEGORIES),
  proficiency: z.enum(SKILL_PROFICIENCIES),
  yearsUsed: z.union([z.literal("").transform(() => null), z.null(), z.coerce.number().int().min(0).max(80)]),
  isPrimary: zBool,
  sortOrder: z.coerce.number().int().min(0).max(100000),
}).partial();

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Skill not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateSkillSchema);
  if ("error" in parsed) return parsed.error;

  // Only fields actually provided are updated
  const update = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v !== undefined)
  ) as z.infer<typeof UpdateSkillSchema>;
  if (Object.keys(update).length === 0) return NextResponse.json({ success: true });

  await db
    .update(skills)
    .set(update)
    .where(and(eq(skills.id, id), eq(skills.userId, auth.userId)));

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Skill not found" }, { status: 404 });

  await db
    .delete(skills)
    .where(and(eq(skills.id, id), eq(skills.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
