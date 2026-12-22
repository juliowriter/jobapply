import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generatedDocuments, applications, jobListings, users } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { buildSafeDocumentHtml, documentHtmlToText, type DocType } from "@/lib/document-html";
import { withBrowser } from "@/lib/browser";
import { parseId } from "@/lib/validate";
import { PDF_DIR, ensurePdfDir, resolvePdfFile, pdfDownloadUrl, deletePdfFile } from "@/lib/pdf-storage";

async function getOwnedDoc(docId: number, userId: number) {
  if (!Number.isInteger(docId) || docId <= 0) return null;
  const [doc] = await db
    .select({
      id: generatedDocuments.id,
      docType: generatedDocuments.docType,
      contentHtml: generatedDocuments.contentHtml,
      pdfPath: generatedDocuments.pdfPath,
      jobTitle: jobListings.title,
      userName: users.name,
    })
    .from(generatedDocuments)
    .innerJoin(applications, eq(generatedDocuments.applicationId, applications.id))
    .innerJoin(jobListings, eq(applications.jobListingId, jobListings.id))
    .innerJoin(users, eq(applications.userId, users.id))
    .where(and(eq(generatedDocuments.id, docId), eq(applications.userId, userId)))
    .limit(1);
  return doc || null;
}

/** Download the document's PDF (owner only). */
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const doc = await getOwnedDoc(parseId(params.id) ?? 0, auth.userId);
  if (!doc || !doc.pdfPath) {
    return NextResponse.json({ error: "PDF not found" }, { status: 404 });
  }

  let file: Buffer;
  try {
    file = await fs.promises.readFile(resolvePdfFile(doc.pdfPath));
  } catch {
    return NextResponse.json({ error: "PDF not found" }, { status: 404 });
  }

  // Recruiters see this name: "Ana-Silva-Data-Engineer.pdf"
  const slug = (text: string, max: number) =>
    text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").slice(0, max).replace(/^-+|-+$/g, "");
  const downloadName = [slug(doc.userName, 60), slug(doc.jobTitle, 60), doc.docType === "resume" ? "" : "Cover-Letter"]
    .filter(Boolean).join("-") + ".pdf";
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${downloadName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Render (optionally updated) HTML to PDF and store it privately. */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const doc = await getOwnedDoc(parseId(params.id) ?? 0, auth.userId);
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const docType = doc.docType as DocType;

  // Optionally update HTML before generating PDF (always sanitized + rewrapped)
  let html = doc.contentHtml;
  try {
    const body = await req.json();
    if (typeof body.contentHtml === "string" && body.contentHtml) {
      html = buildSafeDocumentHtml(body.contentHtml, docType);
      await db
        .update(generatedDocuments)
        .set({ contentHtml: html, contentText: documentHtmlToText(html) })
        .where(eq(generatedDocuments.id, doc.id));
    }
  } catch {
    // No body or invalid JSON — use existing HTML
  }

  try {
    const fullHtml = buildSafeDocumentHtml(html, docType, `${doc.userName} - ${doc.jobTitle}${docType === "resume" ? "" : " - Cover Letter"}`);
    const filename = await generatePdf(fullHtml, doc.id, docType);

    await db
      .update(generatedDocuments)
      .set({ pdfPath: filename })
      .where(eq(generatedDocuments.id, doc.id));

    // Remove the previous render
    if (doc.pdfPath && path.basename(doc.pdfPath) !== filename) {
      deletePdfFile(doc.pdfPath);
    }

    return NextResponse.json({ pdfPath: pdfDownloadUrl(doc.id, filename) });
  } catch (err) {
    console.error("PDF generation error:", err);
    return NextResponse.json({ error: "PDF generation failed. Please try again." }, { status: 500 });
  }
}

async function generatePdf(html: string, docId: number, docType: string): Promise<string> {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const puppeteer = require("puppeteer-core");
  /* eslint-enable @typescript-eslint/no-require-imports */

  ensurePdfDir();
  const filename = `${docType}-${docId}-${Date.now()}.pdf`;
  const outputPath = path.join(PDF_DIR, filename);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type BrowserLike = { close(): Promise<void>; newPage(): Promise<any> };
  await withBrowser<BrowserLike, void>(
    puppeteer,
    ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
    async (browser) => {
      const page = await browser.newPage();
      // The document is static: no scripts, and no network access at all.
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on("request", (request: { url(): string; abort(r?: string): Promise<void>; continue(): Promise<void> }) => {
        const url = request.url();
        if (url.startsWith("data:") || url === "about:blank") {
          request.continue().catch(() => {});
        } else {
          request.abort("blockedbyclient").catch(() => {});
        }
      });
      await page.setContent(html, { waitUntil: "load", timeout: 20000 });
      await page.pdf({
        path: outputPath,
        format: "Letter",
        printBackground: false,
        displayHeaderFooter: false,
        timeout: 30000,
      });
    },
  );

  return filename;
}
