import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { deletePdfFile } from "@/lib/pdf-storage";
import { sanitizeJobHtml } from "@/lib/sanitize";
import { z } from "zod";
import { parseBody, parseId, zBool } from "@/lib/validate";
import { jobListings, applications, applicationEvents, generatedDocuments } from "@/lib/schema";
import { eq, and, inArray } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";


const UpdateJobSchema = z.object({
  isHidden: zBool.optional(),
  dismissReason: z.string().trim().max(2000).nullable().optional(),
});

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const getId = parseId(params.id);
  if (!getId) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const [job] = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.id, getId), eq(jobListings.userId, auth.userId)))
    .limit(1);

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  // Check if there's an application for this job
  const [app] = await db
    .select()
    .from(applications)
    .where(
      and(eq(applications.jobListingId, job.id), eq(applications.userId, auth.userId))
    )
    .limit(1);

  const rawData = parseJson<Record<string, unknown>>(job.rawData, {});

  return NextResponse.json({
    ...job,
    descriptionHtml: job.descriptionHtml ? sanitizeJobHtml(job.descriptionHtml) : job.descriptionHtml,
    requiredSkills: parseJson(job.requiredSkills, []),
    requirements: parseJson(job.requirements, []),
    application: app || null,
    publisher: job.source === "jsearch" && rawData.job_publisher ? String(rawData.job_publisher) : null,
  });
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const jobId = parseId(params.id);
  if (!jobId) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateJobSchema);
  if ("error" in parsed) return parsed.error;
  const body = parsed.data;
  const updates: { isHidden?: boolean; dismissReason?: string | null } = {};

  if (body.isHidden !== undefined) {
    updates.isHidden = body.isHidden;
    // Unhiding clears the dismiss reason
    if (!body.isHidden) updates.dismissReason = null;
  }
  if (body.dismissReason !== undefined) {
    updates.dismissReason = body.dismissReason || null;
  }

  if (Object.keys(updates).length > 0) {
    await db
      .update(jobListings)
      .set(updates)
      .where(and(eq(jobListings.id, jobId), eq(jobListings.userId, auth.userId)));
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const jobId = parseId(params.id);
  if (!jobId) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  // Verify ownership
  const [job] = await db
    .select({ id: jobListings.id })
    .from(jobListings)
    .where(and(eq(jobListings.id, jobId), eq(jobListings.userId, auth.userId)))
    .limit(1);

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  // Find related applications to cascade delete
  const apps = await db
    .select({ id: applications.id })
    .from(applications)
    .where(and(eq(applications.jobListingId, jobId), eq(applications.userId, auth.userId)));

  if (apps.length > 0) {
    const appIds = apps.map((a) => a.id);
    // Delete application events and generated documents
    await db.delete(applicationEvents).where(inArray(applicationEvents.applicationId, appIds));
    const docFiles = await db
      .select({ pdfPath: generatedDocuments.pdfPath })
      .from(generatedDocuments)
      .where(inArray(generatedDocuments.applicationId, appIds));
    docFiles.forEach((d) => deletePdfFile(d.pdfPath));
    await db.delete(generatedDocuments).where(inArray(generatedDocuments.applicationId, appIds));
    // Delete applications
    await db.delete(applications).where(inArray(applications.id, appIds));
  }

  // Delete the job listing
  await db.delete(jobListings).where(and(eq(jobListings.id, jobId), eq(jobListings.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
