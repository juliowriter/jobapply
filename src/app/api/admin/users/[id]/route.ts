import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db, pool } from "@/lib/db";
import { users, creditTransactions, fraudFlags, signupSignals } from "@/lib/schema";
import { and, eq, desc } from "drizzle-orm";
import { addCredits, grantSignupBonus, grantReferralBonus, hasReceivedSignupBonus } from "@/lib/credits";
import { calculateAccountScore } from "@/lib/account-score";
import { deletePdfFile } from "@/lib/pdf-storage";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const userId = parseInt(params.id);

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      credits: users.credits,
      isAdmin: users.isAdmin,
      emailVerified: users.emailVerified,
      blockedAt: users.blockedAt,
      blockReason: users.blockReason,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const transactions = await db
    .select()
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, userId))
    .orderBy(desc(creditTransactions.createdAt))
    .limit(100);

  const flags = await db
    .select()
    .from(fraudFlags)
    .where(eq(fraudFlags.userId, userId))
    .orderBy(desc(fraudFlags.createdAt));

  const signals = await db
    .select()
    .from(signupSignals)
    .where(eq(signupSignals.userId, userId))
    .limit(1);

  const score = await calculateAccountScore(userId);

  return NextResponse.json({
    ...user,
    transactions,
    fraudFlags: flags,
    signupSignals: signals[0] || null,
    accountScore: score,
  });
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const userId = parseInt(params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // Adjust credits
  if ("creditAdjustment" in body && body.creditAdjustment !== 0) {
    const amount = Number(body.creditAdjustment);
    if (!Number.isInteger(amount) || Math.abs(amount) > 1_000_000) {
      return NextResponse.json({ error: "creditAdjustment must be a whole number" }, { status: 400 });
    }
    const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 500) : "Admin adjustment";

    if (amount > 0) {
      await addCredits(userId, amount, "admin_adjustment", reason);
    } else if (amount < 0) {
      // Parameterized + transactional; balance can't go below zero
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(`SELECT credits FROM users WHERE id = ? FOR UPDATE`, [userId]);
        const current = (rows as { credits: number }[])[0];
        if (!current) {
          await connection.rollback();
          return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        const newBalance = Math.max(0, current.credits + amount);
        await connection.execute(`UPDATE users SET credits = ? WHERE id = ?`, [newBalance, userId]);
        await connection.execute(
          `INSERT INTO credit_transactions (user_id, amount, type, description, balance_after)
           VALUES (?, ?, 'admin_adjustment', ?, ?)`,
          [userId, newBalance - current.credits, reason, newBalance]
        );
        await connection.commit();
      } catch (err) {
        await connection.rollback();
        throw err;
      } finally {
        connection.release();
      }
    }
  }

  // Toggle admin
  if ("isAdmin" in body) {
    await db
      .update(users)
      .set({ isAdmin: body.isAdmin === true })
      .where(eq(users.id, userId));
  }

  // Resolve fraud flag
  if ("resolveFlagId" in body) {
    await db
      .update(fraudFlags)
      .set({ resolved: true })
      .where(eq(fraudFlags.id, Number(body.resolveFlagId)));
  }

  // Block / Unblock user
  if ("block" in body) {
    if (body.block) {
      await db
        .update(users)
        .set({ blockedAt: new Date(), blockReason: typeof body.blockReason === "string" && body.blockReason ? body.blockReason.slice(0, 1000) : null })
        .where(eq(users.id, userId));
    } else {
      await db
        .update(users)
        .set({ blockedAt: null, blockReason: null })
        .where(eq(users.id, userId));
    }
  }

  // Manually verify email
  if (body.verifyEmail) {
    const [u] = await db
      .select({
        emailVerified: users.emailVerified,
        referredById: users.referredById,
        name: users.name,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const [verifyResult] = u && !u.emailVerified
      ? await db
          .update(users)
          .set({
            emailVerified: true,
            verificationCode: null,
            verificationCodeExpiresAt: null,
          })
          .where(and(eq(users.id, userId), eq(users.emailVerified, false)))
      : [{ affectedRows: 0 }];

    // Only the first verification pays bonuses (an email change resets emailVerified)
    if (u && Number(verifyResult.affectedRows) === 1 && !(await hasReceivedSignupBonus(userId))) {
      // Grant signup bonus
      await grantSignupBonus(userId, !!u.referredById);

      // Grant referral bonus to referrer
      if (u.referredById) {
        try {
          await grantReferralBonus(u.referredById, u.name);
        } catch (err) {
          console.error("Referral bonus error:", err);
        }
      }
    }
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const userId = parseInt(params.id);

  // Prevent self-deletion
  if (userId === auth.userId) {
    return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 });
  }

  // Verify user exists
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Delete all user data in FK-safe order using a transaction
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Collect PDF files to remove after the DB delete commits
    const [pdfRows] = await connection.execute(
      `SELECT gd.pdf_path FROM generated_documents gd JOIN applications a ON gd.application_id = a.id WHERE a.user_id = ? AND gd.pdf_path IS NOT NULL`,
      [userId]
    );

    // Documents (via applications)
    await connection.execute(
      `DELETE gd FROM generated_documents gd JOIN applications a ON gd.application_id = a.id WHERE a.user_id = ?`,
      [userId]
    );
    // Application events (via applications)
    await connection.execute(
      `DELETE ae FROM application_events ae JOIN applications a ON ae.application_id = a.id WHERE a.user_id = ?`,
      [userId]
    );
    // Applications
    await connection.execute(`DELETE FROM applications WHERE user_id = ?`, [userId]);
    // Search runs (via search_configs)
    await connection.execute(
      `DELETE sr FROM search_runs sr JOIN search_configs sc ON sr.search_config_id = sc.id WHERE sc.user_id = ?`,
      [userId]
    );
    // Job listings
    await connection.execute(`DELETE FROM job_listings WHERE user_id = ?`, [userId]);
    // Search configs
    await connection.execute(`DELETE FROM search_configs WHERE user_id = ?`, [userId]);
    // Skills, experience, education, certifications
    await connection.execute(`DELETE FROM skills WHERE user_id = ?`, [userId]);
    await connection.execute(`DELETE FROM work_experience WHERE user_id = ?`, [userId]);
    await connection.execute(`DELETE FROM education WHERE user_id = ?`, [userId]);
    await connection.execute(`DELETE FROM certifications WHERE user_id = ?`, [userId]);
    // Source credentials
    await connection.execute(`DELETE FROM source_credentials WHERE user_id = ?`, [userId]);
    // Credit transactions
    await connection.execute(`DELETE FROM credit_transactions WHERE user_id = ?`, [userId]);
    // Fraud flags
    await connection.execute(`DELETE FROM fraud_flags WHERE user_id = ?`, [userId]);
    // Signup signals
    await connection.execute(`DELETE FROM signup_signals WHERE user_id = ?`, [userId]);
    // User
    await connection.execute(`DELETE FROM users WHERE id = ?`, [userId]);

    await connection.commit();
    for (const row of pdfRows as Array<{ pdf_path: string }>) {
      deletePdfFile(row.pdf_path);
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    await connection.rollback();
    console.error("Delete user error:", err);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  } finally {
    connection.release();
  }
}
