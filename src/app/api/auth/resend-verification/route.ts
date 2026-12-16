import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { sendVerificationEmail } from "@/lib/email";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { generateVerificationCode, VERIFICATION_CODE_TTL_MS } from "@/lib/verification";

export async function POST(req: NextRequest) {
  try {
    let body: { email?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const lowerEmail = typeof body.email === "string" ? body.email.toLowerCase().trim() : "";

    if (!lowerEmail) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    // Max 3 resends per email per hour, 10 per IP per hour
    const perEmail = rateLimit(`resend:email:${lowerEmail}`, 3, 60 * 60 * 1000);
    const perIp = rateLimit(`resend:ip:${getClientIp(req) || "unknown"}`, 10, 60 * 60 * 1000);
    if (!perEmail.ok || !perIp.ok) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, lowerEmail))
      .limit(1);

    if (!user) {
      // Don't reveal whether email exists
      return NextResponse.json({ success: true });
    }

    if (user.emailVerified) {
      // Same response as for unknown emails (no account enumeration)
      return NextResponse.json({ success: true });
    }

    // Generate new code
    const verificationCode = generateVerificationCode();
    const codeExpiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MS);

    await db
      .update(users)
      .set({
        verificationCode,
        verificationCodeExpiresAt: codeExpiresAt,
        verificationAttempts: 0,
      })
      .where(eq(users.id, user.id));

    await sendVerificationEmail(lowerEmail, verificationCode);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
