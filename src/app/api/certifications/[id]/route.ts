import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { certifications } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { parseId } from "@/lib/validate";

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Certification not found" }, { status: 404 });

  await db
    .delete(certifications)
    .where(and(eq(certifications.id, id), eq(certifications.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
