import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { applications, jobListings } from "@/lib/schema";
import { runCharged } from "@/lib/charge";
import { parseBody, zId } from "@/lib/validate";
import { ensureApplication, generateDocument, saveDocumentVersion } from "@/services/document-generation";

const GenerateSchema = z.object({
  jobListingId: zId,
  docType: z.enum(["resume", "cover_letter"]),
  customInstructions: z.string().max(5000).optional(),
  timeZone: z.string().max(64).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, GenerateSchema);
  if ("error" in parsed) return parsed.error;
  const { jobListingId, docType, customInstructions, timeZone } = parsed.data;

  // Validate the job belongs to this user BEFORE charging anything
  const [job] = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.id, jobListingId), eq(jobListings.userId, auth.userId)))
    .limit(1);
  if (!job) {
    return NextResponse.json({ error: "Job listing not found" }, { status: 404 });
  }

  const label = docType === "resume" ? "Resume generation" : "Cover letter generation";
  return runCharged(auth.userId, docType, label, async () => {
    const doc = await generateDocument(auth.userId, docType, job, formatToday(timeZone), customInstructions || "");
    const app = await ensureApplication(auth.userId, jobListingId);
    const saved = await saveDocumentVersion(app.id, docType, doc);
    if (docType === "resume" && app.status === "interested") {
      await db.update(applications).set({ status: "resume_generated" }).where(eq(applications.id, app.id));
    }
    return saved;
  });
}

/** Today's date where the user is; the server runs in UTC. */
function formatToday(timeZone = "America/New_York"): string {
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
  try {
    return new Date().toLocaleDateString("en-US", { ...opts, timeZone });
  } catch {
    return new Date().toLocaleDateString("en-US", { ...opts, timeZone: "America/New_York" });
  }
}
