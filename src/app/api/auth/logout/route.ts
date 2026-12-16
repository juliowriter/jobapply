import { NextResponse } from "next/server";
import { removeAuthCookie, removeAdminBackupCookie, removeImpersonatingCookie } from "@/lib/auth";

export async function POST() {
  await removeAuthCookie();
  await removeAdminBackupCookie();
  await removeImpersonatingCookie();
  return NextResponse.json({ success: true });
}
