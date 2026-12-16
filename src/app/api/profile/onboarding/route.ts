import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  let body: { onboardingCompleted?: unknown; tourCompleted?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const update: Record<string, boolean> = {};

  // Onboarding can only be completed, never reset (the free onboarding resume
  // import depends on it)
  if (body.onboardingCompleted === true) {
    update.onboardingCompleted = true;
  }
  if (typeof body.tourCompleted === "boolean") {
    update.tourCompleted = body.tourCompleted;
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  await db.update(users).set(update).where(eq(users.id, auth.userId));

  return NextResponse.json({ success: true });
}
