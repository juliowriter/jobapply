import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { applications, generatedDocuments, jobListings } from "@/lib/schema";
import { parseJson } from "@/lib/json-parse";
import { runCharged } from "@/lib/charge";
import { extractBodyContent } from "@/lib/document-html";
import { sanitizeDocumentBody } from "@/lib/sanitize";
import { parseBody, parseId } from "@/lib/validate";
import { improveDocument, saveDocumentVersion } from "@/services/document-generation";

const ImproveSchema = z.object({
  instruction: z.string().trim().min(3, "Describe what to change").max(2000),
  /** Editor content, so unsaved manual edits are included */
  contentHtml: z.string().max(100_000).optional(),
});

/** Apply an instruction to a document and save the result as a new version. */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, ImproveSchema);
  if ("error" in parsed) return parsed.error;

  const [row] = await db
    .select({ doc: generatedDocuments, job: jobListings })
    .from(generatedDocuments)
    .innerJoin(applications, eq(generatedDocuments.applicationId, applications.id))
    .innerJoin(jobListings, eq(applications.jobListingId, jobListings.id))
    .where(and(eq(generatedDocuments.id, parseId(params.id) ?? 0), eq(applications.userId, auth.userId)))
    .limit(1);
  if (!row || row.doc.docType === "interview_prep") {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
  const { doc, job } = row;
  const docType = doc.docType as "resume" | "cover_letter";
  const body = sanitizeDocumentBody(extractBodyContent(parsed.data.contentHtml || doc.contentHtml));
  const { keywords } = parseJson<{ keywords: string[] }>(doc.matchReport, { keywords: [] });

  return runCharged(auth.userId, "improve_document", "Improve with AI", async () => {
    const improved = await improveDocument(auth.userId, docType, job, body, parsed.data.instruction, keywords);
    return saveDocumentVersion(doc.applicationId, docType, improved);
  });
}
