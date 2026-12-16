import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { verifyPassword, createToken, setAuthCookie, removeAdminBackupCookie, removeImpersonatingCookie } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { rateLimit, resetRateLimit, getClientIp } from "@/lib/rate-limit";

// bcrypt hash of a random string; used so unknown emails take as long as known ones
const DUMMY_HASH = "$2b$10$Xa2fixb4NO60ZuiaxMrxF.jZFT.8oXBssB.KVzzER/uUb8dQbGTCG";

export async function POST(req: NextRequest) {
  try {
    let body: { email?: unknown; password?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const email = typeof body.email === "string" ? body.email.toLowerCase().trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    // Brute-force protection: per account and per IP
    const ip = getClientIp(req) || "unknown";
    const perEmail = rateLimit(`login:email:${email}`, 10, 15 * 60 * 1000);
    const perIp = rateLimit(`login:ip:${ip}`, 30, 15 * 60 * 1000);
    if (!perEmail.ok || !perIp.ok) {
      const retryAfter = Math.max(perEmail.ok ? 0 : perEmail.retryAfterSeconds, perIp.ok ? 0 : perIp.retryAfterSeconds);
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    const valid = await verifyPassword(password, user?.passwordHash || DUMMY_HASH);
    if (!user || !valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    resetRateLimit(`login:email:${email}`);

    if (!user.emailVerified) {
      return NextResponse.json(
        { error: "Please verify your email to continue.", needsVerification: true, email: user.email },
        { status: 403 }
      );
    }

    const token = createToken(user.id, user.tokenVersion);
    await setAuthCookie(token);
    await removeAdminBackupCookie();
    await removeImpersonatingCookie();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
