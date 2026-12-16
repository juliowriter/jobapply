import { db } from "@/lib/db";
import { users, workExperience, fraudFlags } from "@/lib/schema";
import { eq, ne, and } from "drizzle-orm";

interface SimilarityMatch {
  userId: number;
  matchType: "name" | "phone" | "profile_email" | "work_experience";
  details: string;
}

interface SimilarityResult {
  suspicious: boolean;
  matches: SimilarityMatch[];
}

/**
 * Check if a user's profile data matches any other user's profile.
 * Does NOT block the user — just flags for admin review.
 */
export async function checkProfileSimilarity(userId: number): Promise<SimilarityResult> {
  const matches: SimilarityMatch[] = [];

  const [currentUser] = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      profileEmail: users.profileEmail,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!currentUser) return { suspicious: false, matches: [] };

  const otherUsers = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      profileEmail: users.profileEmail,
    })
    .from(users)
    .where(ne(users.id, userId));

  // 1. Name match (case-insensitive, trimmed)
  if (currentUser.name) {
    const normalizedName = normalizeName(currentUser.name);
    for (const other of otherUsers) {
      if (other.name && normalizeName(other.name) === normalizedName) {
        matches.push({
          userId: other.id,
          matchType: "name",
          details: `Same name: "${currentUser.name}"`,
        });
      }
    }
  }

  // 2. Phone match (normalized)
  if (currentUser.phone) {
    const normalizedPhone = normalizePhone(currentUser.phone);
    if (normalizedPhone.length >= 7) {
      for (const other of otherUsers) {
        if (other.phone && normalizePhone(other.phone) === normalizedPhone) {
          matches.push({
            userId: other.id,
            matchType: "phone",
            details: `Same phone: "${currentUser.phone}"`,
          });
        }
      }
    }
  }

  // 3. Profile email match
  if (currentUser.profileEmail) {
    const lowerEmail = currentUser.profileEmail.toLowerCase().trim();
    for (const other of otherUsers) {
      if (other.profileEmail && other.profileEmail.toLowerCase().trim() === lowerEmail) {
        matches.push({
          userId: other.id,
          matchType: "profile_email",
          details: `Same profile email: "${currentUser.profileEmail}"`,
        });
      }
    }
  }

  // 4. Work experience overlap
  const currentExp = await db
    .select({
      company: workExperience.company,
      title: workExperience.title,
      startDate: workExperience.startDate,
      endDate: workExperience.endDate,
    })
    .from(workExperience)
    .where(eq(workExperience.userId, userId));

  if (currentExp.length > 0) {
    // Get unique other user IDs that have experience
    const otherUserIds = otherUsers.map((u) => u.id);
    if (otherUserIds.length > 0) {
      const otherExp = await db
        .select({
          userId: workExperience.userId,
          company: workExperience.company,
          title: workExperience.title,
          startDate: workExperience.startDate,
          endDate: workExperience.endDate,
        })
        .from(workExperience)
        .where(ne(workExperience.userId, userId));

      // Group by other user
      const expByUser = new Map<number, typeof otherExp>();
      for (const exp of otherExp) {
        const existing = expByUser.get(exp.userId) || [];
        existing.push(exp);
        expByUser.set(exp.userId, existing);
      }

      for (const [otherUserId, otherExps] of Array.from(expByUser.entries())) {
        const overlaps = findExperienceOverlaps(currentExp, otherExps);
        if (overlaps.length >= 2) {
          matches.push({
            userId: otherUserId,
            matchType: "work_experience",
            details: `${overlaps.length} overlapping work experiences: ${overlaps.join(", ")}`,
          });
        }
      }
    }
  }

  // Store flags if suspicious
  if (matches.length > 0) {
    // Deduplicate: don't flag the same user+type combo if already flagged
    for (const match of matches) {
      const [existing] = await db
        .select({ id: fraudFlags.id })
        .from(fraudFlags)
        .where(
          and(
            eq(fraudFlags.userId, userId),
            eq(fraudFlags.flagType, "profile_similarity"),
            eq(fraudFlags.matchedUserId, match.userId)
          )
        )
        .limit(1);

      if (!existing) {
        await db.insert(fraudFlags).values({
          userId,
          flagType: "profile_similarity",
          details: match.details,
          matchedUserId: match.userId,
        });
      }
    }
  }

  return {
    suspicious: matches.length > 0,
    matches,
  };
}

function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-\(\)\+\.]/g, "");
}

function findExperienceOverlaps(
  current: { company: string; title: string; startDate: string | Date; endDate: string | Date | null }[],
  other: { company: string; title: string; startDate: string | Date; endDate: string | Date | null }[]
): string[] {
  const overlaps: string[] = [];

  for (const c of current) {
    for (const o of other) {
      if (normalizeCompany(c.company) === normalizeCompany(o.company) && normalizeTitle(c.title) === normalizeTitle(o.title)) {
        // Same company — check for overlapping dates
        const cStart = new Date(c.startDate).getTime();
        const cEnd = c.endDate ? new Date(c.endDate).getTime() : Date.now();
        const oStart = new Date(o.startDate).getTime();
        const oEnd = o.endDate ? new Date(o.endDate).getTime() : Date.now();

        if (cStart <= oEnd && oStart <= cEnd) {
          overlaps.push(`${c.company} (${c.title})`);
          break;
        }
      }
    }
  }

  return overlaps;
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().trim().replace(/\s+/g, " ");
}

function normalizeCompany(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[,.]|inc|llc|ltd|corp|corporation|company|co\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
