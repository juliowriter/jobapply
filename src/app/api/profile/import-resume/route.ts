import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { and, eq, isNull } from "drizzle-orm";
import { checkCredits, deductCredits, addCredits, getCreditCost } from "@/lib/credits";
import { extractProfileFromText, saveExtractedData } from "@/services/profile-import";
import { checkProfileSimilarity } from "@/lib/profile-similarity";
import { PDFParse } from "pdf-parse";
import { fixPdfText } from "@/lib/pdf-text-fix";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  // 1. Parse uploaded file
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "PDF file required" }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    return NextResponse.json({ error: "Only PDF files are accepted" }, { status: 400 });
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large. Maximum 5MB." }, { status: 400 });
  }

  // 2. Blocked accounts can't import, free or not
  const cost = await getCreditCost("resume_import");
  const creditCheck = await checkCredits(auth.userId, cost);
  if (creditCheck.blocked) {
    return NextResponse.json(
      { error: creditCheck.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
      { status: 403 }
    );
  }

  // One free import during onboarding, claimed atomically so it can't be repeated
  const isOnboarding = req.nextUrl.searchParams.get("onboarding") === "1";
  let skipCredits = false;
  if (isOnboarding) {
    const [claim] = await db
      .update(users)
      .set({ freeResumeImportUsedAt: new Date() })
      .where(and(
        eq(users.id, auth.userId),
        eq(users.onboardingCompleted, false),
        isNull(users.freeResumeImportUsedAt),
      ));
    skipCredits = Number(claim.affectedRows) === 1;
  }

  // 3. Credit check and deduction (skipped during onboarding)
  let creditsDeducted = false;
  if (!skipCredits) {
    if (!creditCheck.sufficient) {
      return NextResponse.json(
        { error: `Insufficient credits. Need ${cost}, have ${creditCheck.currentBalance}` },
        { status: 402 }
      );
    }

    if (!creditCheck.isAdmin) {
      const deduction = await deductCredits(auth.userId, cost, "Resume import (PDF parsing)");
      if (!deduction.success) {
        return NextResponse.json({ error: deduction.error }, { status: 402 });
      }
      creditsDeducted = true;
    }
  }

  try {
    // 3. Extract text from PDF
    const buffer = Buffer.from(await file.arrayBuffer());
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    let textResult;
    try {
      textResult = await parser.getText();
    } finally {
      await parser.destroy().catch(() => {});
    }
    const resumeText = fixPdfText(textResult.text);

    if (!resumeText || resumeText.trim().length < 50) {
      throw new Error("Could not extract sufficient text from PDF. The file may be image-based or corrupted.");
    }

    // 4. Send to OpenAI for structured extraction
    const extracted = await extractProfileFromText(resumeText);

    // 5. Save to database
    const summary = await saveExtractedData(auth.userId, extracted);

    // Run profile similarity check in background
    checkProfileSimilarity(auth.userId).catch((err2) =>
      console.error("Profile similarity check error:", err2)
    );

    return NextResponse.json({ success: true, summary });
  } catch (err) {
    console.error("Resume import error:", err);
    if (creditsDeducted) {
      try {
        await addCredits(auth.userId, cost, "refund", "Refund: Resume import failed");
      } catch (refundErr) {
        console.error("Credit refund failed:", refundErr);
      }
    }
    if (skipCredits) {
      // Give the free onboarding import back so the user can retry
      await db.update(users).set({ freeResumeImportUsedAt: null }).where(eq(users.id, auth.userId)).catch(() => {});
    }
    return NextResponse.json(
      { error: "Resume import failed. Please try again or use a different file." + (creditsDeducted ? " Your credits have been refunded." : "") },
      { status: 500 }
    );
  }
}
