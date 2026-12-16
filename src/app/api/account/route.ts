import { NextRequest, NextResponse } from "next/server";
import { requireAuth, revokeSessions, createToken, setAuthCookie, removeAuthCookie } from "@/lib/auth";
import { isDisposableEmail, normalizeEmail } from "@/lib/disposable-emails";
import { sendVerificationEmail } from "@/lib/email";
import { generateVerificationCode, VERIFICATION_CODE_TTL_MS } from "@/lib/verification";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { and, eq, ne, or } from "drizzle-orm";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
import bcrypt from "bcrypt";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const [user] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, auth.userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(user);
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  let body: { email?: unknown; currentPassword?: unknown; newPassword?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email.toLowerCase().trim() : "";
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, auth.userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Both changes require the current password (a stolen session alone must
  // not be enough to take over the account)
  const wantsEmailChange = !!email && email !== user.email;
  const wantsPasswordChange = !!newPassword;
  if (!wantsEmailChange && !wantsPasswordChange) {
    return NextResponse.json({ success: true });
  }
  if (!currentPassword || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
  }

  // Change password
  if (wantsPasswordChange) {
    if (newPassword.length < 8 || newPassword.length > 200) {
      return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.update(users).set({ passwordHash }).where(eq(users.id, auth.userId));
  }

  // Change login email → must be re-verified
  if (wantsEmailChange) {
    if (!EMAIL_RE.test(email) || email.length > 255) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (isDisposableEmail(email)) {
      return NextResponse.json({ error: "Please use a permanent email address" }, { status: 400 });
    }
    const normalized = normalizeEmail(email);
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(or(eq(users.email, email), eq(users.normalizedEmail, normalized)), ne(users.id, auth.userId)))
      .limit(1);
    if (existing) {
      return NextResponse.json({ error: "This email is already in use by another account" }, { status: 409 });
    }

    const verificationCode = generateVerificationCode();
    try {
      await db.update(users).set({
        email,
        normalizedEmail: normalized,
        emailVerified: false,
        verificationCode,
        verificationCodeExpiresAt: new Date(Date.now() + VERIFICATION_CODE_TTL_MS),
        verificationAttempts: 0,
      }).where(eq(users.id, auth.userId));
    } catch (err) {
      const code = (err as { code?: string })?.code || (err as { cause?: { code?: string } })?.cause?.code;
      if (code === "ER_DUP_ENTRY") {
        return NextResponse.json({ error: "This email is already in use by another account" }, { status: 409 });
      }
      throw err;
    }

    // Log out everywhere; the user signs back in by verifying the new address
    await revokeSessions(auth.userId);
    await removeAuthCookie();
    await sendVerificationEmail(email, verificationCode);
    return NextResponse.json({ success: true, needsVerification: true, email });
  }

  // Password changed: revoke other sessions, keep this one
  const newVersion = await revokeSessions(auth.userId);
  await setAuthCookie(createToken(auth.userId, newVersion));
  return NextResponse.json({ success: true });
}
