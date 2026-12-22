import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    // Fail closed: never sign/verify tokens with a guessable fallback secret
    throw new Error("JWT_SECRET is missing or too short (min 32 chars)");
  }
  return secret;
}
const COOKIE_NAME = "jobapply_token";
const ADMIN_COOKIE_NAME = "jobapply_admin_token";
const IMPERSONATING_COOKIE_NAME = "jobapply_impersonating";
const TOKEN_EXPIRY = "7d";

export interface TokenPayload {
  userId: number;
  /** users.token_version at issue time; bumping it revokes all sessions */
  tv?: number;
}

export function createToken(userId: number, tokenVersion = 0): string {
  return jwt.sign({ userId, tv: tokenVersion }, getJwtSecret(), { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): TokenPayload | null {
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret) as TokenPayload;
  } catch {
    return null;
  }
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function setAuthCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // "lax", not "strict": returning from Stripe or an email link must stay logged in
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
}

export async function removeAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getAuthToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value || null;
}

export async function getCurrentUser(): Promise<TokenPayload | null> {
  const token = await getAuthToken();
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Verify the session cookie and that the session hasn't been revoked
 * (user deleted, or token_version bumped by a password/email change).
 */
export async function requireAuth(req: NextRequest): Promise<TokenPayload | NextResponse> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const payload = verifyToken(token);
  if (!payload || !Number.isInteger(payload.userId)) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }
  const [user] = await db
    .select({ tokenVersion: users.tokenVersion })
    .from(users)
    .where(eq(users.id, payload.userId))
    .limit(1);
  if (!user || (payload.tv ?? 0) !== user.tokenVersion) {
    return NextResponse.json({ error: "Session expired. Please log in again." }, { status: 401 });
  }
  return payload;
}

/** Revoke every existing session for a user. */
export async function revokeSessions(userId: number): Promise<number> {
  await db
    .update(users)
    .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, userId));
  const [u] = await db.select({ tokenVersion: users.tokenVersion }).from(users).where(eq(users.id, userId)).limit(1);
  return u?.tokenVersion ?? 0;
}

// --- Impersonation cookie helpers ---

export async function setAdminBackupCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
}

export async function getAdminBackupToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ADMIN_COOKIE_NAME)?.value || null;
}

export async function removeAdminBackupCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}

export async function setImpersonatingCookie(userId: number, userName: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(IMPERSONATING_COOKIE_NAME, `${userId}:${userName}`, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
}

export async function removeImpersonatingCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(IMPERSONATING_COOKIE_NAME);
}
