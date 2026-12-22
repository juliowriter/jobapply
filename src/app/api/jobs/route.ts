import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { jobListings, applications } from "@/lib/schema";
import { eq, desc, and, like, or, sql, isNotNull, isNull, inArray, notInArray } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";
import { UnsafeUrlError } from "@/lib/safe-url";
import { fetchPageContent } from "@/lib/fetch-page";
import { PDFParse } from "pdf-parse";
import { fixPdfText } from "@/lib/pdf-text-fix";
import { checkCredits, deductCredits, addCredits, getCreditCost } from "@/lib/credits";
import { cleanDescriptionText } from "@/lib/clean-description";
import { z } from "zod";
import { parseBody } from "@/lib/validate";


// AI-extracted values are untrusted: anything outside the DB enum would fail the insert
const WORK_TYPES = ["remote", "hybrid", "onsite", "unknown"] as const;
const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "freelance", "internship", "unknown"] as const;
/** Every other status means the user has applied, whatever happened next */
const NOT_YET_APPLIED = ["interested", "resume_generated"] as const;
const SALARY_PERIODS = ["hourly", "daily", "weekly", "monthly", "yearly"] as const;

function pickEnum<T extends string, F extends T | null>(value: unknown, allowed: readonly T[], fallback: F): T | F {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function toIntOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n < 100_000_000 ? Math.round(n) : null;
}


/** Optional positive int; "" / null → null */
const zOptionalSalary = z
  .union([z.literal("").transform(() => null), z.null(), z.coerce.number().int().min(0).max(100_000_000)])
  .optional();

// JSON body for manual entry (title + description) or URL import (url)
const CreateJobSchema = z.object({
  url: z.string().trim().max(2000).optional().transform((v) => v || undefined),
  title: z.string().trim().max(500).optional().transform((v) => v || undefined),
  description: z.string().max(100_000).optional().transform((v) => (v && v.trim() ? v : undefined)),
  company: z.string().trim().max(300).optional(),
  location: z.string().trim().max(300).nullable().optional(),
  workType: z.enum(WORK_TYPES).optional().catch("unknown"),
  salaryMin: zOptionalSalary,
  salaryMax: zOptionalSalary,
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const url = new URL(req.url);
  // Clamp pagination: page >= 1, limit 1..100 (bad values fall back to defaults)
  const rawPage = parseInt(url.searchParams.get("page") || "1");
  const rawLimit = parseInt(url.searchParams.get("limit") || "50");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 50;
  const search = (url.searchParams.get("search") || "").slice(0, 200);
  const workType = url.searchParams.get("workType") || "";
  const source = url.searchParams.get("source") || "";
  const showHidden = url.searchParams.get("showHidden") === "true";
  const hasApplication = url.searchParams.get("hasApplication") === "true";
  const appliedOnly = url.searchParams.get("appliedOnly") === "true";
  const hideApplied = url.searchParams.get("hideApplied") === "true";
  const sortBy = url.searchParams.get("sortBy") || "discovered_at";
  const sortOrder = url.searchParams.get("sortOrder") || "desc";

  const conditions = [eq(jobListings.userId, auth.userId)];

  if (!showHidden) {
    conditions.push(eq(jobListings.isHidden, false));
  }

  if (search) {
    conditions.push(
      or(
        like(jobListings.title, `%${search}%`),
        like(jobListings.company, `%${search}%`)
      )!
    );
  }

  if (workType) {
    conditions.push(eq(jobListings.workType, workType as "remote" | "hybrid" | "onsite" | "unknown"));
  }

  if (source) {
    conditions.push(eq(jobListings.source, source));
  }

  if (hasApplication) {
    conditions.push(isNotNull(applications.id));
  }

  if (appliedOnly) {
    conditions.push(notInArray(applications.status, [...NOT_YET_APPLIED]));
  }

  if (hideApplied) {
    conditions.push(or(isNull(applications.status), inArray(applications.status, [...NOT_YET_APPLIED]))!);
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const baseQuery = db
    .select({
      job: jobListings,
      applicationStatus: applications.status,
      applicationAppliedAt: applications.appliedAt,
    })
    .from(jobListings)
    .leftJoin(applications, and(
      eq(applications.jobListingId, jobListings.id),
      eq(applications.userId, auth.userId)
    ));

  const [countResult] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(jobListings)
    .leftJoin(applications, and(
      eq(applications.jobListingId, jobListings.id),
      eq(applications.userId, auth.userId)
    ))
    .where(where);

  const orderCol = sortBy === "match_score" ? jobListings.matchScore
    : sortBy === "posted_at" ? jobListings.postedAt
    : jobListings.discoveredAt;

  const rows = await baseQuery
    .where(where)
    .orderBy(sortOrder === "asc" ? orderCol! : desc(orderCol!))
    .limit(limit)
    .offset((page - 1) * limit);

  const parsedJobs = rows.map((r) => {
    const rawData = parseJson<Record<string, unknown>>(r.job.rawData, {});
    return {
      ...r.job,
      requiredSkills: parseJson(r.job.requiredSkills, []),
      applicationStatus: r.applicationStatus || null,
      applicationAppliedAt: r.applicationAppliedAt || null,
      publisher: r.job.source === "jsearch" && rawData.job_publisher ? String(rawData.job_publisher) : null,
    };
  });

  return NextResponse.json({
    jobs: parsedJobs,
    total: countResult.count,
    page,
    totalPages: Math.ceil(countResult.count / limit),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const contentType = req.headers.get("content-type") || "";

  // Mode C: File upload (PDF or TXT) — costs credits (AI extraction)
  const urlImportCost = await getCreditCost("url_import");
  if (contentType.includes("multipart/form-data")) {
    const creditCheck = await checkCredits(auth.userId, urlImportCost);
    if (creditCheck.blocked) {
      return NextResponse.json(
        { error: creditCheck.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
        { status: 403 }
      );
    }
    if (!creditCheck.sufficient) {
      return NextResponse.json(
        { error: `Insufficient credits. Need ${urlImportCost}, have ${creditCheck.currentBalance}` },
        { status: 402 }
      );
    }
    return handleFileUpload(req, auth.userId, creditCheck.isAdmin, urlImportCost);
  }

  const parsedBody = await parseBody(req, CreateJobSchema);
  if ("error" in parsedBody) return parsedBody.error;
  const { url, title, description, company, location, workType, salaryMin, salaryMax } = parsedBody.data;

  // Mode B: Manual entry — requires title + description (free, no AI)
  if (title && description) {
    // Check duplicate by URL if provided
    if (url) {
      const [existing] = await db
        .select()
        .from(jobListings)
        .where(and(eq(jobListings.userId, auth.userId), eq(jobListings.sourceUrl, url)))
        .limit(1);
      if (existing) {
        return NextResponse.json({ job: { ...existing, requiredSkills: parseJson(existing.requiredSkills, []) }, duplicate: true });
      }
    }

    const [result] = await db.insert(jobListings).values({
      userId: auth.userId,
      source: "manual",
      sourceId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sourceUrl: url || "",
      title,
      company: company || "Unknown",
      location: location || null,
      workType: workType || "unknown",
      employmentType: "unknown",
      description: cleanDescriptionText(description).slice(0, 60000),
      salaryMin: salaryMin || null,
      salaryMax: salaryMax || null,
      postedAt: new Date(),
    });

    const jobId = Number(result.insertId);
    return NextResponse.json({ job: { id: jobId, title, company: company || "Unknown", source: "manual" } }, { status: 201 });
  }

  // Mode A: URL extraction — requires url, costs credits (AI extraction)
  if (!url) {
    return NextResponse.json({ error: "Provide a URL, or a title and description" }, { status: 400 });
  }

  const creditCheck2 = await checkCredits(auth.userId, urlImportCost);
  if (creditCheck2.blocked) {
    return NextResponse.json(
      { error: creditCheck2.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
      { status: 403 }
    );
  }
  if (!creditCheck2.sufficient) {
    return NextResponse.json(
      { error: `Insufficient credits. Need ${urlImportCost}, have ${creditCheck2.currentBalance}` },
      { status: 402 }
    );
  }

  return extractFromUrl(url, auth.userId, creditCheck2.isAdmin, urlImportCost);
}

async function handleFileUpload(req: NextRequest, userId: number, isAdmin: boolean, importCost: number = 2) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "File required" }, { status: 400 });
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large. Maximum 5MB." }, { status: 400 });
  }

  const name = file.name.toLowerCase();
  const isPdf = name.endsWith(".pdf") || file.type === "application/pdf";
  const isTxt = name.endsWith(".txt") || file.type === "text/plain";

  if (!isPdf && !isTxt) {
    return NextResponse.json({ error: "Only PDF and TXT files are accepted" }, { status: 400 });
  }

  let pageText: string;
  try {
    if (isPdf) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const textResult = await parser.getText();
        pageText = fixPdfText(textResult.text);
      } finally {
        await parser.destroy().catch(() => {});
      }
    } else {
      pageText = fixPdfText(await file.text());
    }
  } catch {
    return NextResponse.json({ error: "Could not read file. It may be corrupted or image-based." }, { status: 422 });
  }

  if (!pageText || pageText.trim().length < 50) {
    return NextResponse.json({ error: "Not enough text extracted from file. Try manual entry instead." }, { status: 422 });
  }

  // Deduct credits before AI extraction
  if (!isAdmin) {
    const deduction = await deductCredits(userId, importCost, "Job import from file");
    if (!deduction.success) {
      return NextResponse.json({ error: deduction.error }, { status: 402 });
    }
  }

  return extractFromText(pageText, "", userId, isAdmin, importCost);
}

async function extractFromUrl(url: string, userId: number, isAdmin: boolean, importCost: number = 2) {
  // Check duplicate URL
  const [existing] = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.userId, userId), eq(jobListings.sourceUrl, url)))
    .limit(1);
  if (existing) {
    return NextResponse.json({ job: { ...existing, requiredSkills: parseJson(existing.requiredSkills, []) }, duplicate: true });
  }

  // Fetch URL content (simple fetch → Puppeteer/Chromium fallback)
  let pageText: string;
  try {
    pageText = await fetchPageContent(url);
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return NextResponse.json({ error: "That URL can't be imported. Please use a public http(s) job posting link." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not fetch URL. The page may require login or be behind a paywall. Try manual entry instead." }, { status: 422 });
  }

  if (pageText.length < 50) {
    return NextResponse.json({ error: "Page content too short — may require JavaScript or login. Try manual entry instead." }, { status: 422 });
  }

  // Deduct credits before AI extraction
  if (!isAdmin) {
    const deduction = await deductCredits(userId, importCost, "Job import from URL");
    if (!deduction.success) {
      return NextResponse.json({ error: deduction.error }, { status: 402 });
    }
  }

  return extractFromText(pageText, url, userId, isAdmin, importCost);
}

async function extractFromText(pageText: string, sourceUrl: string, userId: number, isAdmin: boolean, importCost: number = 2) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      if (!isAdmin) await addCredits(userId, importCost, "refund", "Job import refund — config error");
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 });
    }

    const truncatedText = pageText.slice(0, 15000);

    // Call 1: Extract metadata (small JSON, no description — avoids truncation)
    const metadataResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(60_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-6-luna",
        reasoning_effort: "none",
        messages: [
          {
            role: "system",
            content: "You extract structured job listing metadata from web page content. Always respond with valid JSON only, no markdown or extra text.",
          },
          {
            role: "user",
            content: `Extract job listing metadata from this content. Return ONLY valid JSON with these fields (NO description field):
{
  "isJobListing": true or false,
  "title": "job title",
  "company": "company name",
  "location": "location or null",
  "workType": "remote" or "hybrid" or "onsite" or "unknown",
  "employmentType": "full_time" or "part_time" or "contract" or "freelance" or "internship" or "unknown",
  "salaryMin": number or null,
  "salaryMax": number or null,
  "salaryCurrency": "USD" or other currency code or null,
  "salaryPeriod": "yearly" or "monthly" or "hourly" or null,
  "requiredSkills": ["skill1", "skill2"],
  "seniorityLevel": "junior" or "mid" or "senior" or "staff" or "lead" or "principal" or null
}

Set "isJobListing" to false if the content is not a job posting (e.g., error page, login page, security challenge, company homepage without a specific job).
Salary values should be annual amounts in their raw number form (e.g., 150000 not 150k).
If a field cannot be determined, use null or "unknown" as appropriate.

Content:
${truncatedText}`,
          },
        ],
        temperature: 0.3,
        max_completion_tokens: 2000,
      }),
    });

    if (!metadataResponse.ok) {
      const errText = await metadataResponse.text();
      console.error("Job metadata extraction OpenAI error:", metadataResponse.status, errText);
      if (!isAdmin) await addCredits(userId, importCost, "refund", "Job import refund — AI error");
      return NextResponse.json({ error: "AI extraction failed. Try manual entry instead." }, { status: 422 });
    }

    const metadataData = await metadataResponse.json();
    let metadataContent = (metadataData.choices?.[0]?.message?.content || "").trim();

    // Strip markdown code blocks if present
    if (metadataContent.startsWith("```")) {
      metadataContent = metadataContent.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
    }

    let extracted;
    try {
      extracted = JSON.parse(metadataContent);
    } catch {
      const jsonMatch = metadataContent.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error("Job metadata extraction: no JSON found:", metadataContent.slice(0, 500));
        if (!isAdmin) await addCredits(userId, importCost, "refund", "Job import refund — parse error");
        return NextResponse.json({ error: "Could not extract job details. Try manual entry instead." }, { status: 422 });
      }
      try {
        extracted = JSON.parse(jsonMatch[0]);
      } catch (parseErr) {
        console.error("Job metadata extraction: JSON parse failed:", parseErr, "Content:", metadataContent.slice(0, 500));
        if (!isAdmin) await addCredits(userId, importCost, "refund", "Job import refund — parse error");
        return NextResponse.json({ error: "Could not extract job details. Try manual entry instead." }, { status: 422 });
      }
    }

    // Validate: must be a real job listing with a title
    if (!extracted.isJobListing || !extracted.title) {
      if (!isAdmin) await addCredits(userId, importCost, "refund", "Job import refund — not a job listing");
      return NextResponse.json({ error: "This page doesn't appear to contain a job listing. Try manual entry instead." }, { status: 422 });
    }

    // Call 2: Extract full job description (plain text, not JSON — no truncation concern)
    const descResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(60_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-6-luna",
        reasoning_effort: "none",
        messages: [
          {
            role: "system",
            content: "You extract and clean up job descriptions from web page content. Return ONLY the job description text — no JSON, no markdown formatting, no extra commentary.",
          },
          {
            role: "user",
            content: `Extract the full job description from this page content. Include all details: responsibilities, requirements, qualifications, benefits, and any other relevant information about the role. Remove navigation text, headers, footers, and other non-job content. Return ONLY the clean description text.

Content:
${truncatedText}`,
          },
        ],
        temperature: 0.3,
        max_completion_tokens: 8000,
      }),
    });

    let description = cleanDescriptionText(pageText.slice(0, 5000)); // fallback
    if (descResponse.ok) {
      const descData = await descResponse.json();
      const descContent = (descData.choices?.[0]?.message?.content || "").trim();
      if (descContent.length > 50) {
        description = cleanDescriptionText(descContent);
      }
    } else {
      console.error("Job description extraction failed, using raw text fallback");
    }

    const [result] = await db.insert(jobListings).values({
      userId,
      source: "manual",
      sourceId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sourceUrl: sourceUrl.slice(0, 2000),
      title: (extracted.title || "Untitled Position").slice(0, 500),
      company: (extracted.company || "Unknown").slice(0, 300),
      location: extracted.location ? String(extracted.location).slice(0, 300) : null,
      workType: pickEnum(extracted.workType, WORK_TYPES, "unknown"),
      employmentType: pickEnum(extracted.employmentType, EMPLOYMENT_TYPES, "unknown"),
      description,
      salaryMin: toIntOrNull(extracted.salaryMin),
      salaryMax: toIntOrNull(extracted.salaryMax),
      salaryCurrency: typeof extracted.salaryCurrency === "string" && /^[A-Za-z]{3}$/.test(extracted.salaryCurrency) ? extracted.salaryCurrency.toUpperCase() : null,
      salaryPeriod: pickEnum(extracted.salaryPeriod, SALARY_PERIODS, null),
      requiredSkills: Array.isArray(extracted.requiredSkills)
        ? extracted.requiredSkills.filter((x: unknown): x is string => typeof x === "string" && x.length <= 100).slice(0, 50)
        : null,
      seniorityLevel: typeof extracted.seniorityLevel === "string" ? extracted.seniorityLevel.slice(0, 50) : null,
      postedAt: new Date(),
    });

    const jobId = Number(result.insertId);
    return NextResponse.json({
      job: {
        id: jobId,
        title: extracted.title || "Untitled Position",
        company: extracted.company || "Unknown",
        source: "manual",
      },
    }, { status: 201 });
  } catch (err) {
    console.error("Job extraction error:", err);
    if (!isAdmin) await addCredits(userId, importCost, "refund", "Job import refund — unexpected error");
    return NextResponse.json({ error: "Failed to extract job details. Try manual entry instead." }, { status: 422 });
  }
}
