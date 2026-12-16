import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const [user] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, auth.userId)).limit(1);
  if (!user?.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    claude: !!process.env.CLAUDE_API_KEY,
    jsearch: !!process.env.JSEARCH_API_KEY,
  });
}
