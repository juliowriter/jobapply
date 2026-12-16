import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { applications, applicationEvents, jobListings } from "@/lib/schema";
import { eq, desc, and } from "drizzle-orm";
import { z } from "zod";
import { parseBody, zId } from "@/lib/validate";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select({
      id: applications.id,
      status: applications.status,
      appliedAt: applications.appliedAt,
      notes: applications.notes,
      offeredSalary: applications.offeredSalary,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      jobTitle: jobListings.title,
      company: jobListings.company,
      location: jobListings.location,
      workType: jobListings.workType,
      sourceUrl: jobListings.sourceUrl,
      jobListingId: applications.jobListingId,
    })
    .from(applications)
    .innerJoin(jobListings, eq(applications.jobListingId, jobListings.id))
    .where(eq(applications.userId, auth.userId))
    .orderBy(desc(applications.updatedAt));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, z.object({ jobListingId: zId }));
  if ("error" in parsed) return parsed.error;
  const { jobListingId } = parsed.data;

  // Ownership check: the listing must belong to the caller
  const [ownedListing] = await db
    .select({ id: jobListings.id })
    .from(jobListings)
    .where(and(eq(jobListings.id, jobListingId), eq(jobListings.userId, auth.userId)))
    .limit(1);
  if (!ownedListing) {
    return NextResponse.json({ error: "Job listing not found" }, { status: 404 });
  }

  // Check if application already exists
  const [existing] = await db
    .select()
    .from(applications)
    .where(
      and(eq(applications.userId, auth.userId), eq(applications.jobListingId, jobListingId))
    )
    .limit(1);

  if (existing) {
    return NextResponse.json({ id: existing.id });
  }

  const result = await db.insert(applications).values({
    userId: auth.userId,
    jobListingId,
    status: "interested",
  });

  const insertId = Number(result[0].insertId);

  // Log event
  await db.insert(applicationEvents).values({
    applicationId: insertId,
    eventType: "status_change",
    newValue: "interested",
  });

  return NextResponse.json({ id: insertId }, { status: 201 });
}
