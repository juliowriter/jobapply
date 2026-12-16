import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generatedDocuments, applications, jobListings } from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import { pdfDownloadUrl } from "@/lib/pdf-storage";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select({
      id: generatedDocuments.id,
      docType: generatedDocuments.docType,
      version: generatedDocuments.version,
      isActive: generatedDocuments.isActive,
      pdfPath: generatedDocuments.pdfPath,
      modelUsed: generatedDocuments.modelUsed,
      createdAt: generatedDocuments.createdAt,
      jobTitle: jobListings.title,
      company: jobListings.company,
    })
    .from(generatedDocuments)
    .innerJoin(applications, eq(generatedDocuments.applicationId, applications.id))
    .innerJoin(jobListings, eq(applications.jobListingId, jobListings.id))
    .where(eq(applications.userId, auth.userId))
    .orderBy(desc(generatedDocuments.createdAt));

  return NextResponse.json(result.map((d) => ({ ...d, pdfPath: pdfDownloadUrl(d.id, d.pdfPath) })));
}
