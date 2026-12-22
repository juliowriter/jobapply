import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generatedDocuments, applications, jobListings } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { buildSafeDocumentHtml, documentHtmlToText, type DocType } from "@/lib/document-html";
import { pdfDownloadUrl, deletePdfFile } from "@/lib/pdf-storage";
import { parseId } from "@/lib/validate";
import { parseJson } from "@/lib/json-parse";
import { buildMatchReport } from "@/lib/document-check";

async function getOwnedDocument(docId: number, userId: number) {
  if (!docId) return null; // invalid id param → 404
  const [doc] = await db
    .select({
      id: generatedDocuments.id,
      applicationId: generatedDocuments.applicationId,
      docType: generatedDocuments.docType,
      contentHtml: generatedDocuments.contentHtml,
      contentText: generatedDocuments.contentText,
      pdfPath: generatedDocuments.pdfPath,
      matchReport: generatedDocuments.matchReport,
      version: generatedDocuments.version,
      isActive: generatedDocuments.isActive,
      createdAt: generatedDocuments.createdAt,
      jobTitle: jobListings.title,
      company: jobListings.company,
    })
    .from(generatedDocuments)
    .innerJoin(applications, eq(generatedDocuments.applicationId, applications.id))
    .innerJoin(jobListings, eq(applications.jobListingId, jobListings.id))
    .where(and(eq(generatedDocuments.id, docId), eq(applications.userId, userId)))
    .limit(1);
  return doc || null;
}

/** Computed on read, so it follows the user's edits. Only resumes are keyword-matched. */
function matchReportFor(docType: string, stored: unknown, html: string) {
  const { keywords } = parseJson<{ keywords: string[] }>(stored, { keywords: [] });
  return docType === "resume" && keywords.length > 0 ? buildMatchReport(documentHtmlToText(html), keywords) : null;
}

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const doc = await getOwnedDocument(parseId(params.id) ?? 0, auth.userId);
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json({
    ...doc,
    contentHtml: buildSafeDocumentHtml(doc.contentHtml, doc.docType as DocType),
    pdfPath: pdfDownloadUrl(doc.id, doc.pdfPath),
    matchReport: matchReportFor(doc.docType, doc.matchReport, doc.contentHtml),
  });
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const doc = await getOwnedDocument(parseId(params.id) ?? 0, auth.userId);
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  let contentHtml: unknown;
  try {
    ({ contentHtml } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (typeof contentHtml !== "string" || !contentHtml) {
    return NextResponse.json({ error: "contentHtml required" }, { status: 400 });
  }
  if (contentHtml.length > 500_000) {
    return NextResponse.json({ error: "Document is too large" }, { status: 413 });
  }

  await db
    .update(generatedDocuments)
    // The existing PDF shows the old text, so it must not stay downloadable
    .set({
      contentHtml: buildSafeDocumentHtml(contentHtml, doc.docType as DocType),
      contentText: documentHtmlToText(contentHtml),
      pdfPath: null,
    })
    .where(eq(generatedDocuments.id, doc.id));
  deletePdfFile(doc.pdfPath);

  return NextResponse.json({ success: true, matchReport: matchReportFor(doc.docType, doc.matchReport, contentHtml) });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const doc = await getOwnedDocument(parseId(params.id) ?? 0, auth.userId);
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  // Delete PDF file from disk
  deletePdfFile(doc.pdfPath);

  await db.delete(generatedDocuments).where(eq(generatedDocuments.id, doc.id));

  return NextResponse.json({ success: true });
}
