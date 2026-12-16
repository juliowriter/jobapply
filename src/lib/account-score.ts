import { db, pool } from "@/lib/db";
import { users, skills, workExperience, education } from "@/lib/schema";
import { eq, sql } from "drizzle-orm";

interface ScoreBreakdown {
  total: number;
  details: Record<string, number>;
}

/**
 * Calculate an account legitimacy score (0-100).
 * Higher scores indicate more legitimate accounts.
 */
export async function calculateAccountScore(userId: number): Promise<ScoreBreakdown> {
  const details: Record<string, number> = {};

  // Has profile (name, title, location) — +15
  const [user] = await db
    .select({
      name: users.name,
      currentTitle: users.currentTitle,
      location: users.location,
      onboardingCompleted: users.onboardingCompleted,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) return { total: 0, details: {} };

  const hasProfile = user.name && user.currentTitle && user.location;
  details.profile = hasProfile ? 15 : 0;

  // Has skills (>= 3) — +10
  const [skillCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(skills)
    .where(eq(skills.userId, userId));
  details.skills = skillCount.count >= 3 ? 10 : 0;

  // Has work experience (>= 1) — +15
  const [expCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(workExperience)
    .where(eq(workExperience.userId, userId));
  details.experience = expCount.count >= 1 ? 15 : 0;

  // Has education (>= 1) — +5
  const [eduCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(education)
    .where(eq(education.userId, userId));
  details.education = eduCount.count >= 1 ? 5 : 0;

  // Completed onboarding — +5
  details.onboarding = user.onboardingCompleted ? 5 : 0;

  // Generated >= 1 document — +15
  const connection = await pool.getConnection();
  try {
    const [docRows] = await connection.execute(
      `SELECT COUNT(*) as count FROM generated_documents gd
       JOIN applications a ON gd.application_id = a.id
       WHERE a.user_id = ?`,
      [userId]
    );
    const docCount = (docRows as { count: number }[])[0].count;
    details.documents = docCount >= 1 ? 15 : 0;
  } finally {
    connection.release();
  }

  // Has >= 1 job search — +10
  const connection2 = await pool.getConnection();
  try {
    const [searchRows] = await connection2.execute(
      `SELECT COUNT(*) as count FROM search_runs sr
       JOIN search_configs sc ON sr.search_config_id = sc.id
       WHERE sc.user_id = ?`,
      [userId]
    );
    const searchCount = (searchRows as { count: number }[])[0].count;
    details.searches = searchCount >= 1 ? 10 : 0;
  } finally {
    connection2.release();
  }

  // Account age > 7 days — +10
  const ageMs = Date.now() - new Date(user.createdAt).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  details.accountAge = ageDays > 7 ? 10 : 0;

  // Has Stripe purchase — +15
  const connection3 = await pool.getConnection();
  try {
    const [purchaseRows] = await connection3.execute(
      `SELECT COUNT(*) as count FROM credit_transactions
       WHERE user_id = ? AND type = 'purchase'`,
      [userId]
    );
    const purchaseCount = (purchaseRows as { count: number }[])[0].count;
    details.purchase = purchaseCount >= 1 ? 15 : 0;
  } finally {
    connection3.release();
  }

  const total = Object.values(details).reduce((sum, v) => sum + v, 0);
  return { total, details };
}
