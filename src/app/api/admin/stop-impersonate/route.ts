import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import {
  verifyToken,
  setAuthCookie,
  removeAdminBackupCookie,
  removeImpersonatingCookie,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  const adminToken = req.cookies.get("jobapply_admin_token")?.value;
  if (!adminToken) {
    return NextResponse.json(
      { error: "No admin session found" },
      { status: 400 }
    );
  }

  const payload = verifyToken(adminToken);
  if (!payload) {
    await removeAdminBackupCookie();
    await removeImpersonatingCookie();
    return NextResponse.json(
      { error: "Admin session expired. Please log in again." },
      { status: 401 }
    );
  }

  // Verify this user is actually an admin
  const [user] = await db
    .select({ isAdmin: users.isAdmin, tokenVersion: users.tokenVersion })
    .from(users)
    .where(eq(users.id, payload.userId))
    .limit(1);

  if (!user?.isAdmin || (payload.tv ?? 0) !== user.tokenVersion) {
    await removeAdminBackupCookie();
    await removeImpersonatingCookie();
    return NextResponse.json({ error: "Not an admin account" }, { status: 403 });
  }

  // Restore admin token
  await setAuthCookie(adminToken);
  await removeAdminBackupCookie();
  await removeImpersonatingCookie();

  return NextResponse.json({ success: true });
}
