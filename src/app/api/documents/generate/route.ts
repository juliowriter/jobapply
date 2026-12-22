import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  users, skills, workExperience, education, languages,
  jobListings, applications, generatedDocuments,
} from "@/lib/schema";
import { eq, and, asc, desc } from "drizzle-orm";
import Anthropic from "@anthropic-ai/sdk";
import { parseJson } from "@/lib/json-parse";
import { checkCredits, deductCredits, addCredits, getCreditCost } from "@/lib/credits";
import { buildSafeDocumentHtml, documentHtmlToText } from "@/lib/document-html";

const GENERATION_MODEL = "claude-sonnet-5-5";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  let body: { jobListingId?: unknown; docType?: unknown; customInstructions?: unknown; timeZone?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const jobListingId = Number(body.jobListingId);
  const docType = body.docType;
  const customInstructions = typeof body.customInstructions === "string"
    ? body.customInstructions.slice(0, 5000)
    : undefined;

  const today = formatToday(body.timeZone);

  if (!Number.isInteger(jobListingId) || jobListingId <= 0 || (docType !== "resume" && docType !== "cover_letter")) {
    return NextResponse.json({ error: "Valid jobListingId and docType (resume | cover_letter) required" }, { status: 400 });
  }

  const apiKey = process.env.CLAUDE_API_KEY;
  if (!apiKey) {
    console.error("CLAUDE_API_KEY is not configured");
    return NextResponse.json({ error: "Document generation is temporarily unavailable" }, { status: 500 });
  }

  // Validate the job belongs to this user BEFORE charging anything
  const [job] = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.id, jobListingId), eq(jobListings.userId, auth.userId)))
    .limit(1);
  if (!job) {
    return NextResponse.json({ error: "Job listing not found" }, { status: 404 });
  }

  // Credit check
  const cost = await getCreditCost(docType === "resume" ? "resume" : "cover_letter");
  const creditCheck = await checkCredits(auth.userId, cost);
  if (creditCheck.blocked) {
    return NextResponse.json(
      { error: creditCheck.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
      { status: 403 }
    );
  }
  if (!creditCheck.sufficient) {
    return NextResponse.json(
      { error: `Insufficient credits. Need ${cost}, have ${creditCheck.currentBalance}` },
      { status: 402 }
    );
  }

  let creditsDeducted = false;
  if (!creditCheck.isAdmin) {
    const deduction = await deductCredits(auth.userId, cost, `${docType === "resume" ? "Resume" : "Cover letter"} generation`);
    if (!deduction.success) {
      return NextResponse.json({ error: deduction.error }, { status: 402 });
    }
    creditsDeducted = true;
  }

  // Everything after the deduction is inside one try so every failure refunds
  try {
    // Ensure application exists (tolerate a concurrent insert hitting uk_user_listing)
    let [app] = await db
      .select()
      .from(applications)
      .where(and(eq(applications.userId, auth.userId), eq(applications.jobListingId, jobListingId)))
      .limit(1);

    if (!app) {
      try {
        await db.insert(applications).values({
          userId: auth.userId,
          jobListingId,
          status: "interested",
        });
      } catch (insertErr) {
        if ((insertErr as { code?: string })?.code !== "ER_DUP_ENTRY" &&
            (insertErr as { cause?: { code?: string } })?.cause?.code !== "ER_DUP_ENTRY") {
          throw insertErr;
        }
      }
      [app] = await db
        .select()
        .from(applications)
        .where(and(eq(applications.userId, auth.userId), eq(applications.jobListingId, jobListingId)))
        .limit(1);
      if (!app) throw new Error("Failed to create application");
    }

    // Fetch all profile data
    const [user] = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
    const userSkills = await db.select().from(skills).where(eq(skills.userId, auth.userId)).orderBy(asc(skills.sortOrder));
    const experience = await db.select().from(workExperience).where(eq(workExperience.userId, auth.userId)).orderBy(desc(workExperience.startDate));
    const edu = await db.select().from(education).where(eq(education.userId, auth.userId));
    const userLanguages = await db.select().from(languages).where(eq(languages.userId, auth.userId)).orderBy(asc(languages.sortOrder));

    // Build prompt
    const profileData = {
      name: user.name,
      email: user.profileEmail || user.email,
      phone: user.phone,
      location: user.location,
      linkedin: user.linkedinUrl,
      currentTitle: user.currentTitle,
      yearsExperience: user.yearsExperience,
      summary: user.professionalSummary,
      skills: userSkills.map((s) => ({
        name: s.name,
        category: s.category,
        proficiency: s.proficiency,
        years: s.yearsUsed,
        isPrimary: s.isPrimary,
      })),
      experience: experience.map((e) => ({
        company: e.company,
        title: e.title,
        location: e.location,
        startDate: e.startDate,
        endDate: e.endDate,
        isCurrent: e.endDate ? false : e.isCurrent,
        description: e.description,
        achievements: parseJson(e.achievements, []),
        technologies: parseJson(e.technologies, []),
      })),
      education: edu.map((e) => ({
        institution: e.institution,
        degree: e.degree,
        fieldOfStudy: e.fieldOfStudy,
        description: e.description,
      })),
      languages: userLanguages.map((l) => ({
        name: l.name,
        proficiency: l.proficiency,
      })),
    };

    const jobData = {
      title: job.title,
      company: job.company,
      location: job.location,
      workType: job.workType,
      description: job.description,
      requiredSkills: parseJson(job.requiredSkills, []),
      seniorityLevel: job.seniorityLevel,
    };

    const prompt = docType === "resume"
      ? buildResumePrompt(profileData, jobData, today, customInstructions)
      : buildCoverLetterPrompt(profileData, jobData, today, customInstructions);

    // SDK retries 408/409/429/5xx (incl. 529 overloaded) with backoff
    const client = new Anthropic({ apiKey, maxRetries: 3, timeout: 180_000 });
    const response = await client.beta.messages.create({
      model: GENERATION_MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // Server-side fallback: if the model declines, the API retries on a fallback model
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: prompt }],
    });

    if (response.stop_reason === "refusal") {
      throw new GenerationError("The AI declined to generate this document. Try adjusting your custom instructions.");
    }
    if (response.stop_reason === "max_tokens") {
      throw new GenerationError("The generated document was too long and got cut off. Please try again.");
    }

    const textBlock = response.content.find(
      (b): b is Anthropic.Beta.BetaTextBlock => b.type === "text",
    );
    if (!textBlock || !textBlock.text.trim()) {
      throw new GenerationError("The AI returned an empty document. Please try again.");
    }

    const generatedText = stripCodeFences(textBlock.text)
      .replace(/(\d)\s*—\s*(\d)/g, "$1–$2")
      .replace(/\s*—\s*/g, ", ");

    // Wrap in ATS-friendly HTML
    const html = buildSafeDocumentHtml(generatedText, docType);

    // Get next version number
    const [latestDoc] = await db
      .select()
      .from(generatedDocuments)
      .where(and(eq(generatedDocuments.applicationId, app.id), eq(generatedDocuments.docType, docType)))
      .orderBy(desc(generatedDocuments.version))
      .limit(1);

    const version = latestDoc ? latestDoc.version + 1 : 1;

    // Deactivate previous versions
    if (latestDoc) {
      await db
        .update(generatedDocuments)
        .set({ isActive: false })
        .where(and(eq(generatedDocuments.applicationId, app.id), eq(generatedDocuments.docType, docType)));
    }

    // Save document (no PDF yet — user will edit first)
    const docResult = await db.insert(generatedDocuments).values({
      applicationId: app.id,
      docType,
      contentHtml: html,
      contentText: documentHtmlToText(generatedText),
      modelUsed: response.model || GENERATION_MODEL,
      tokensUsed: response.usage?.output_tokens || 0,
      version,
      isActive: true,
    });
    const docId = Number(docResult[0].insertId);

    // Update application status
    if (docType === "resume" && app.status === "interested") {
      await db
        .update(applications)
        .set({ status: "resume_generated" })
        .where(eq(applications.id, app.id));
    }

    return NextResponse.json({
      id: docId,
      version,
    });
  } catch (err) {
    console.error("Document generation error:", err);
    let refunded = false;
    if (creditsDeducted) {
      try {
        await addCredits(auth.userId, cost, "refund", `Refund: ${docType} generation failed`);
        refunded = true;
      } catch (refundErr) {
        console.error("Credit refund failed:", refundErr);
      }
    }
    const refundNote = refunded ? " Your credits have been refunded." : "";

    if (err instanceof GenerationError) {
      return NextResponse.json({ error: err.message + refundNote }, { status: 502 });
    }
    if (err instanceof Anthropic.APIError && (err.status === 429 || err.status === 529 || (err.status ?? 0) >= 500)) {
      return NextResponse.json(
        { error: "AI service is temporarily busy. Please try again in a minute." + refundNote },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Document generation failed. Please try again." + refundNote },
      { status: 500 }
    );
  }
}

class GenerationError extends Error {}

/** Today's date where the user is; the server runs in UTC. */
function formatToday(timeZone: unknown): string {
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
  try {
    return new Date().toLocaleDateString("en-US", { ...opts, timeZone: typeof timeZone === "string" ? timeZone : "America/New_York" });
  } catch {
    return new Date().toLocaleDateString("en-US", { ...opts, timeZone: "America/New_York" });
  }
}

/** Remove a ```html ... ``` wrapper if the model added one */
function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const m = trimmed.match(/^```(?:html)?\s*\n([\s\S]*?)\n```$/);
  return m ? m[1] : trimmed;
}

function buildResumePrompt(profile: Record<string, unknown>, job: Record<string, unknown>, today: string, customInstructions?: string): string {
  const customSection = customInstructions?.trim()
    ? `\n\nADDITIONAL INSTRUCTIONS FROM CANDIDATE:\n${customInstructions.trim()}\nNote: Follow these instructions while still respecting the critical rules above. You may include information mentioned here even if it's not in the profile data, as the candidate is explicitly providing it.\n`
    : "";

  return `You are an expert resume writer specializing in ATS-optimized resumes tailored to the candidate's target role.

Generate a targeted resume for this specific job listing. The resume must:
1. Rewrite the professional summary to directly address the job requirements
2. Reorder and emphasize skills that match the job description
3. Rephrase experience bullet points to highlight relevant achievements
4. Keep it to 2 pages maximum
5. Use these section headings IN THIS EXACT ORDER: "Professional Summary", "Professional Experience", "Education", "Core Skills", "Languages"

CRITICAL RULES - DO NOT VIOLATE:
- ONLY list skills, technologies, and tools that appear in the candidate's profile (skills list, experience technologies, or achievements).
- NEVER invent, fabricate, or add skills/technologies that are not explicitly listed in the candidate's profile data above.
- If the job requires skills the candidate doesn't have, simply OMIT those skills - do not add them to the resume.
- You may reorder, emphasize, and rephrase the candidate's EXISTING skills and experience to better match the job, but never add new ones.
- The "Core Skills" section must be a strict subset of the candidate's listed skills and technologies from their work experience.
- Do NOT add buzzwords, certifications, or technologies the candidate has not listed.
- The "Languages" section must come ONLY from the candidate's languages list. Format each entry as "Language Name (Level)" with the level capitalized, e.g. "English (Fluent)". If the candidate's languages list is empty, OMIT the Languages section entirely - do not invent languages.

TODAY'S DATE: ${today}

CANDIDATE PROFILE:
${JSON.stringify(profile, null, 2)}

TARGET JOB:
${JSON.stringify(job, null, 2)}
${customSection}
Output the resume content in clean HTML using only these tags: h1, h2, p, ul, li, strong, em, br, hr, span.
Do NOT include <html>, <head>, <body>, or <style> tags - just the content HTML.
Use a single-column layout. No tables, no columns, no images.
Do not use em dashes (—); use commas, colons, or separate sentences instead.
Start with the candidate's name as h1, then a contact info paragraph (email, phone, location, linkedin).
Immediately after the contact paragraph, output a centered bold line with the target job title using exactly: <p style="text-align:center"><strong>Applying for: TITLE</strong></p> where TITLE is the value of the "title" field from the TARGET JOB block above. Then proceed with the section headings in the order specified.`;
}

function buildCoverLetterPrompt(profile: Record<string, unknown>, job: Record<string, unknown>, today: string, customInstructions?: string): string {
  const customSection = customInstructions?.trim()
    ? `\n\nADDITIONAL INSTRUCTIONS FROM CANDIDATE:\n${customInstructions.trim()}\nNote: Follow these instructions while still respecting the critical rules above. You may include information mentioned here even if it's not in the profile data, as the candidate is explicitly providing it.\n`
    : "";

  return `You are an expert cover letter writer for professional positions.

Write a compelling, personalized cover letter for this specific job. The cover letter must:
1. Address the company and role specifically
2. Highlight 2-3 most relevant achievements that match the job requirements
3. Show understanding of the company's likely challenges
4. Be concise (3-4 paragraphs, under 400 words)
5. Have a confident but not arrogant tone
6. Include a clear call to action

CRITICAL RULES:
- ONLY reference skills and experience that exist in the candidate's profile.
- NEVER claim the candidate has skills or experience they don't have.
- If the job requires skills the candidate lacks, you may write something like: "While I don't have direct experience with [X], my extensive work with [related skill from profile] provides a strong transferable foundation."
- Focus the letter on the candidate's ACTUAL strongest matches with the job requirements.
- Never fabricate projects, achievements, or expertise.

TODAY'S DATE: ${today}

CANDIDATE PROFILE:
${JSON.stringify(profile, null, 2)}

TARGET JOB:
${JSON.stringify(job, null, 2)}
${customSection}
Output the cover letter in clean HTML using only: h1, p, strong, em, br.
Do NOT include <html>, <head>, <body>, or <style> tags.
Start with today's date, then the candidate's contact info, then the letter body.
Do not use em dashes (—); use commas, colons, or separate sentences instead.`;
}
