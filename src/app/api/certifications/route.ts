import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { certifications } from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import { parseBody, zDateString } from "@/lib/validate";

const toDateOnly = (v: string | null | undefined) =>
  !v ? null : new Date(v).toISOString().slice(0, 10);

const CreateCertificationSchema = z.object({
  name: z.string().trim().min(1, "Name required").max(200),
  issuingOrg: z.string().trim().max(200).nullable().optional(),
  issueDate: zDateString,
  expiryDate: zDateString,
  credentialUrl: z.string().trim().max(500).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select()
    .from(certifications)
    .where(eq(certifications.userId, auth.userId))
    .orderBy(desc(certifications.issueDate));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreateCertificationSchema);
  if ("error" in parsed) return parsed.error;
  const { name, issuingOrg, issueDate, expiryDate, credentialUrl } = parsed.data;

  const result = await db.insert(certifications).values({
    userId: auth.userId,
    name,
    issuingOrg: issuingOrg || null,
    // DATE columns: "YYYY-MM-DD" strings go straight to the driver
    issueDate: toDateOnly(issueDate) as unknown as Date | null,
    expiryDate: toDateOnly(expiryDate) as unknown as Date | null,
    credentialUrl: credentialUrl || null,
  });

  return NextResponse.json({ id: Number(result[0].insertId) }, { status: 201 });
}
