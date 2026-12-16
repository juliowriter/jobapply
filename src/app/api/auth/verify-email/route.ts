import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { and, eq } from "drizzle-orm";
import { createToken, setAuthCookie } from "@/lib/auth";
import { grantSignupBonus, grantReferralBonus, hasReceivedSignupBonus } from "@/lib/credits";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { codesMatch, MAX_VERIFICATION_ATTEMPTS } from "@/lib/verification";

export async function POST(req: NextRequest) {
  try {
    let body: { email?: unknown; code?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const lowerEmail = typeof body.email === "string" ? body.email.toLowerCase().trim() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!lowerEmail || !code) {
      return NextResponse.json({ error: "Email and code are required" }, { status: 400 });
    }

    // Per-IP throttle on top of the per-code attempt limit below
    const ipLimit = rateLimit(`verify:ip:${getClientIp(req) || "unknown"}`, 30, 15 * 60 * 1000);
    if (!ipLimit.ok) {
      return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, lowerEmail))
      .limit(1);

    if (!user) {
      // Same response as a wrong code, so this can't be used to discover accounts
      return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
    }

    if (user.emailVerified) {
      // Already verified — do NOT issue a session here (that would let anyone
      // log in as any verified user with only their email). User must log in.
      return NextResponse.json({ success: true, alreadyVerified: true });
    }

    if (!user.verificationCode || user.verificationAttempts >= MAX_VERIFICATION_ATTEMPTS) {
      return NextResponse.json({ error: "This code is no longer valid. Please request a new one." }, { status: 400 });
    }

    if (user.verificationCodeExpiresAt && new Date(user.verificationCodeExpiresAt) < new Date()) {
      return NextResponse.json({ error: "Verification code has expired. Please request a new one." }, { status: 400 });
    }

    if (!codesMatch(user.verificationCode, code)) {
      const attempts = user.verificationAttempts + 1;
      await db
        .update(users)
        .set(attempts >= MAX_VERIFICATION_ATTEMPTS
          ? { verificationAttempts: attempts, verificationCode: null, verificationCodeExpiresAt: null }
          : { verificationAttempts: attempts })
        .where(eq(users.id, user.id));
      return NextResponse.json(
        { error: attempts >= MAX_VERIFICATION_ATTEMPTS
            ? "Too many wrong attempts. Please request a new code."
            : "Invalid verification code" },
        { status: 400 }
      );
    }

    // Mark as verified, clear code — conditional so concurrent requests
    // can't grant the signup bonus twice
    const [updateResult] = await db
      .update(users)
      .set({
        emailVerified: true,
        verificationCode: null,
        verificationCodeExpiresAt: null,
        verificationAttempts: 0,
      })
      .where(and(eq(users.id, user.id), eq(users.emailVerified, false)));

    if (Number(updateResult.affectedRows) !== 1) {
      return NextResponse.json({ success: true, alreadyVerified: true });
    }

    // Grant signup + referral bonuses only on the FIRST verification
    // (re-verification after an email change must not pay out again)
    if (!(await hasReceivedSignupBonus(user.id))) {
      const isReferred = !!user.referredById;
      await grantSignupBonus(user.id, isReferred);

      if (user.referredById) {
        try {
          await grantReferralBonus(user.referredById, user.name);
        } catch (err) {
          console.error("Referral bonus error:", err);
        }
      }
    }

    // Log them in
    const token = createToken(user.id, user.tokenVersion);
    await setAuthCookie(token);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Email verification error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
