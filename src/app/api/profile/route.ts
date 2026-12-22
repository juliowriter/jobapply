import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { checkProfileSimilarity } from "@/lib/profile-similarity";
import { z } from "zod";
import { parseBody, zBool } from "@/lib/validate";

/** Optional nullable string column: "" → null */
const zNullableText = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === "" ? null : v));

const UpdateProfileSchema = z.object({
  // name is NOT NULL: ignore null instead of failing the update
  name: z.string().trim().max(100).nullable().optional().transform((v) => (v === null ? undefined : v)),
  profileEmail: zNullableText(255),
  phone: zNullableText(30),
  location: zNullableText(200),
  linkedinUrl: zNullableText(500),
  githubUrl: zNullableText(500),
  portfolioUrl: zNullableText(500),
  professionalSummary: z.string().max(20000).nullable().optional(),
  writingSample: z.string().max(5000).nullable().optional(),
  currentTitle: zNullableText(200),
  yearsExperience: z
    .union([z.literal("").transform(() => null), z.null(), z.coerce.number().int().min(0).max(80)])
    .optional(),
  willingToRelocate: zBool.optional(),
  preferredWorkType: z.enum(["remote", "hybrid", "onsite", "any"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      profileEmail: users.profileEmail,
      phone: users.phone,
      location: users.location,
      linkedinUrl: users.linkedinUrl,
      githubUrl: users.githubUrl,
      portfolioUrl: users.portfolioUrl,
      professionalSummary: users.professionalSummary,
      writingSample: users.writingSample,
      currentTitle: users.currentTitle,
      yearsExperience: users.yearsExperience,
      willingToRelocate: users.willingToRelocate,
      preferredWorkType: users.preferredWorkType,
    })
    .from(users)
    .where(eq(users.id, auth.userId))
    .limit(1);

  return NextResponse.json(user);
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, UpdateProfileSchema);
  if ("error" in parsed) return parsed.error;

  // Only provided fields are updated (unknown keys like email/credits/isAdmin are stripped)
  const update = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v !== undefined)
  ) as Partial<typeof users.$inferInsert>;
  if (Object.keys(update).length === 0) return NextResponse.json({ success: true });

  await db
    .update(users)
    .set(update)
    .where(eq(users.id, auth.userId));

  // Run profile similarity check in background (don't block response)
  checkProfileSimilarity(auth.userId).catch((err) =>
    console.error("Profile similarity check error:", err)
  );

  return NextResponse.json({ success: true });
}
