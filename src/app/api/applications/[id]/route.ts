import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { applications, applicationEvents, jobListings, generatedDocuments } from "@/lib/schema";
import { eq, and, desc } from "drizzle-orm";
import { pdfDownloadUrl } from "@/lib/pdf-storage";
import { sanitizeJobHtml } from "@/lib/sanitize";
import { z } from "zod";
import { parseBody, parseId } from "@/lib/validate";

const APPLICATION_STATUSES = [
  "interested", "resume_generated", "applied", "phone_screen",
  "technical_interview", "onsite_interview", "offer_received",
  "offer_accepted", "offer_declined", "rejected", "withdrawn", "ghosted",
] as const;

const UpdateApplicationSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  notes: z.string().max(20000).nullable().optional(),
  appliedAt: z
    .string()
    .max(40)
    .refine((v) => !isNaN(new Date(v).getTime()), "Invalid date")
    .transform((v) => new Date(v))
    .optional(),
  offeredSalary: z
    .union([z.literal("").transform(() => null), z.null(), z.coerce.number().int().min(0).max(100_000_000)])
    .optional(),
  offeredSalaryCurrency: z.string().regex(/^[A-Za-z]{3}$/, "must be a 3-letter currency code").optional(),
  eventNotes: z.string().max(2000).nullable().optional(),
});

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const appIdParam = parseId(params.id);
  if (!appIdParam) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [app] = await db
    .select()
    .from(applications)
    .where(and(eq(applications.id, appIdParam), eq(applications.userId, auth.userId)))
    .limit(1);

  if (!app) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [job] = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.id, app.jobListingId), eq(jobListings.userId, auth.userId)))
    .limit(1);

  const events = await db
    .select()
    .from(applicationEvents)
    .where(eq(applicationEvents.applicationId, app.id))
    .orderBy(desc(applicationEvents.createdAt));

  const docs = await db
    .select()
    .from(generatedDocuments)
    .where(eq(generatedDocuments.applicationId, app.id))
    .orderBy(desc(generatedDocuments.createdAt));

  return NextResponse.json({
    ...app,
    job: job ? { ...job, descriptionHtml: job.descriptionHtml ? sanitizeJobHtml(job.descriptionHtml) : job.descriptionHtml } : null,
    events,
    documents: docs.map((d) => ({ ...d, pdfPath: pdfDownloadUrl(d.id, d.pdfPath) })),
  });
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const appId = parseId(params.id);
  if (!appId) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateApplicationSchema);
  if ("error" in parsed) return parsed.error;
  const body = parsed.data;

  // Get current state for event logging
  const [current] = await db
    .select()
    .from(applications)
    .where(and(eq(applications.id, appId), eq(applications.userId, auth.userId)))
    .limit(1);

  if (!current) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (body.status) updates.status = body.status;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.appliedAt) updates.appliedAt = body.appliedAt;
  if (body.offeredSalary !== undefined) updates.offeredSalary = body.offeredSalary;
  if (body.offeredSalaryCurrency) updates.offeredSalaryCurrency = body.offeredSalaryCurrency.toUpperCase();
  if (Object.keys(updates).length === 0) return NextResponse.json({ success: true });

  if (body.status === "applied" && !current.appliedAt) {
    updates.appliedAt = new Date();
  }

  await db
    .update(applications)
    .set(updates as Partial<typeof applications.$inferInsert>)
    .where(and(eq(applications.id, appId), eq(applications.userId, auth.userId)));

  // Log status change
  if (body.status && body.status !== current.status) {
    await db.insert(applicationEvents).values({
      applicationId: appId,
      eventType: "status_change",
      oldValue: current.status,
      newValue: body.status,
      notes: body.eventNotes || null,
    });
  }

  return NextResponse.json({ success: true });
}
