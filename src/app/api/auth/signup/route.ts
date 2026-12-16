import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users, signupSignals } from "@/lib/schema";
import { hashPassword } from "@/lib/auth";
import { eq, or } from "drizzle-orm";
import { isDisposableEmail, normalizeEmail } from "@/lib/disposable-emails";
import { sendVerificationEmail } from "@/lib/email";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { generateVerificationCode, VERIFICATION_CODE_TTL_MS } from "@/lib/verification";
import crypto from "crypto";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clamp(value: unknown, max: number): string | null {
  return typeof value === "string" && value ? value.slice(0, max) : null;
}

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 255) : "";
    const email = typeof body.email === "string" ? body.email : "";
    const password = typeof body.password === "string" ? body.password : "";
    const referralCode = typeof body.referralCode === "string" ? body.referralCode.slice(0, 20) : "";
    const agreedToTerms = body.agreedToTerms;
    const deviceSignals = (body.deviceSignals && typeof body.deviceSignals === "object" ? body.deviceSignals : {}) as Record<string, unknown>;

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Name, email, and password are required" }, { status: 400 });
    }

    if (password.length < 8 || password.length > 200) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    if (!agreedToTerms) {
      return NextResponse.json({ error: "You must agree to the Terms of Use and Privacy Policy" }, { status: 400 });
    }

    const lowerEmail = email.toLowerCase().trim();
    if (!EMAIL_RE.test(lowerEmail) || lowerEmail.length > 255) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }

    // Throttle automated signups per IP (nginx limit_req is a second layer)
    const ipAddress = getClientIp(req);
    const ipLimit = rateLimit(`signup:ip:${ipAddress || "unknown"}`, 5, 60 * 60 * 1000);
    if (!ipLimit.ok) {
      return NextResponse.json({ error: "Too many signups from this network. Please try again later." }, { status: 429 });
    }

    // Block disposable email domains
    if (isDisposableEmail(lowerEmail)) {
      return NextResponse.json({ error: "Please use a permanent email address" }, { status: 400 });
    }

    // Duplicate check covers both the exact email and Gmail aliases in either
    // direction (a.b+x@gmail.com vs ab@gmail.com) via the normalized_email column
    const normalized = normalizeEmail(lowerEmail);
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.email, lowerEmail), eq(users.normalizedEmail, normalized)))
      .limit(1);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    // Validate referral code if provided
    let referrer: { id: number; name: string } | null = null;
    if (referralCode) {
      const [found] = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.referralCode, referralCode))
        .limit(1);
      if (found) referrer = found;
    }

    const passwordHash = await hashPassword(password);
    const newReferralCode = crypto.randomBytes(4).toString("hex");
    const verificationCode = generateVerificationCode();
    const codeExpiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MS);

    // User + device signals together, so a bad signal value can't leave a half-created account
    try {
      await db.transaction(async (tx) => {
        const result = await tx.insert(users).values({
          name,
          email: lowerEmail,
          normalizedEmail: normalized,
          passwordHash,
          referralCode: newReferralCode,
          referredById: referrer?.id || null,
          agreedToTermsAt: new Date(),
          emailVerified: false,
          verificationCode,
          verificationCodeExpiresAt: codeExpiresAt,
        });
        const userId = Number(result[0].insertId);

        await tx.insert(signupSignals).values({
          userId,
          ipAddress: clamp(ipAddress, 45),
          userAgent: clamp(req.headers.get("user-agent"), 500),
          screenResolution: clamp(deviceSignals.screenResolution, 20),
          timezone: clamp(deviceSignals.timezone, 50),
          language: clamp(deviceSignals.language, 20),
          platform: clamp(deviceSignals.platform, 50),
        });
      });
    } catch (err) {
      const code = (err as { code?: string; cause?: { code?: string } })?.code
        || (err as { cause?: { code?: string } })?.cause?.code;
      if (code === "ER_DUP_ENTRY") {
        return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
      }
      throw err;
    }

    // Credits (signup + referral bonus) are granted in /api/auth/verify-email
    const emailSent = await sendVerificationEmail(lowerEmail, verificationCode);
    if (!emailSent) {
      console.error("Failed to send verification email to new signup");
    }

    return NextResponse.json({
      needsVerification: true,
      email: lowerEmail,
    }, { status: 201 });
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
