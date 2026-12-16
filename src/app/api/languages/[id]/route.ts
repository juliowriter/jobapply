import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { languages } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { parseBody, parseId } from "@/lib/validate";

const VALID_PROFICIENCIES = ["native", "fluent", "advanced", "regular", "basic"] as const;

const UpdateLanguageSchema = z.object({
  name: z.string().trim().min(1).max(100),
  proficiency: z.enum(VALID_PROFICIENCIES),
  sortOrder: z.coerce.number().int().min(0).max(100000),
}).partial();

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Language not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateLanguageSchema);
  if ("error" in parsed) return parsed.error;
  const { name, proficiency, sortOrder } = parsed.data;

  const update: { name?: string; proficiency?: (typeof VALID_PROFICIENCIES)[number]; sortOrder?: number } = {};
  if (name !== undefined) update.name = name;
  if (proficiency !== undefined) update.proficiency = proficiency;
  if (sortOrder !== undefined) update.sortOrder = sortOrder;
  if (Object.keys(update).length === 0) return NextResponse.json({ success: true });

  await db
    .update(languages)
    .set(update)
    .where(and(eq(languages.id, id), eq(languages.userId, auth.userId)));

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Language not found" }, { status: 404 });

  await db
    .delete(languages)
    .where(and(eq(languages.id, id), eq(languages.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
