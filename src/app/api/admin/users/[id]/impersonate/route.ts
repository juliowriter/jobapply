import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import {
  createToken,
  setAuthCookie,
  setAdminBackupCookie,
  setImpersonatingCookie,
} from "@/lib/auth";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const targetUserId = parseInt(params.id);
  if (isNaN(targetUserId)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  if (targetUserId === auth.userId) {
    return NextResponse.json({ error: "Cannot impersonate yourself" }, { status: 400 });
  }

  const [targetUser] = await db
    .select({ id: users.id, name: users.name, email: users.email, isAdmin: users.isAdmin, tokenVersion: users.tokenVersion })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (targetUser.isAdmin) {
    return NextResponse.json({ error: "Cannot impersonate admin users" }, { status: 403 });
  }

  // Save admin's current token as backup
  const adminToken = req.cookies.get("jobapply_token")?.value;
  if (!adminToken) {
    return NextResponse.json({ error: "No auth token found" }, { status: 401 });
  }
  await setAdminBackupCookie(adminToken);

  // Issue new token for target user
  const impersonatedToken = createToken(targetUser.id, targetUser.tokenVersion);
  console.log(`[audit] admin ${auth.userId} started impersonating user ${targetUser.id}`);
  await setAuthCookie(impersonatedToken);
  await setImpersonatingCookie(targetUser.id, targetUser.name);

  return NextResponse.json({
    success: true,
    userId: targetUser.id,
    userName: targetUser.name,
  });
}
