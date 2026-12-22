import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { searchConfigs } from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";
import { z } from "zod";
import { REQUIREMENT_LEVELS } from "@/services/job-search/job-rules";
import { parseBody, zBool } from "@/lib/validate";

const zStrList = (maxItems: number, maxLen: number) => z.array(z.string().trim().max(maxLen)).max(maxItems);
const zOptionalSalary = z
  .union([z.literal("").transform(() => null), z.null(), z.coerce.number().int().min(0).max(100_000_000)])
  .optional();

const SearchConfigFields = {
  name: z.string().trim().min(1, "Name required").max(100),
  jobTitles: zStrList(100, 200),
  locations: zStrList(50, 200).nullable(),
  workTypes: zStrList(10, 20).nullable(),
  keywords: zStrList(200, 100).nullable(),
  excludedKeywords: zStrList(200, 100).nullable(),
  minSalary: zOptionalSalary,
  maxSalary: zOptionalSalary,
  salaryCurrency: z.string().regex(/^[A-Za-z]{3}$/, "must be a 3-letter currency code").nullable(),
  sources: z.record(z.string().max(50), zBool).nullable(),
  searchFrequencyHours: z.coerce.number().int().min(1).max(24 * 30),
  isActive: zBool,
  excludeClearanceJobs: zBool,
  aiInstructions: z.string().max(10000).nullable(),
  requirementLevel: z.enum(REQUIREMENT_LEVELS),
};

const CreateSearchConfigSchema = z.object({
  ...SearchConfigFields,
  // name/jobTitles required; the rest optional
  locations: SearchConfigFields.locations.optional(),
  workTypes: SearchConfigFields.workTypes.optional(),
  keywords: SearchConfigFields.keywords.optional(),
  excludedKeywords: SearchConfigFields.excludedKeywords.optional(),
  salaryCurrency: SearchConfigFields.salaryCurrency.optional(),
  sources: SearchConfigFields.sources.optional(),
  searchFrequencyHours: SearchConfigFields.searchFrequencyHours.optional(),
  isActive: SearchConfigFields.isActive.optional(),
  excludeClearanceJobs: SearchConfigFields.excludeClearanceJobs.optional(),
  aiInstructions: SearchConfigFields.aiInstructions.optional(),
  requirementLevel: SearchConfigFields.requirementLevel.optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const result = await db
    .select()
    .from(searchConfigs)
    .where(eq(searchConfigs.userId, auth.userId))
    .orderBy(desc(searchConfigs.createdAt));

  const parsed = result.map((r) => ({
    ...r,
    jobTitles: parseJson(r.jobTitles, []),
    locations: parseJson(r.locations, []),
    workTypes: parseJson(r.workTypes, []),
    keywords: parseJson(r.keywords, []),
    excludedKeywords: parseJson(r.excludedKeywords, []),
    sources: parseJson(r.sources, {}),
  }));

  return NextResponse.json(parsed);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, CreateSearchConfigSchema);
  if ("error" in parsed) return parsed.error;
  const {
    name, jobTitles, locations, workTypes, keywords,
    excludedKeywords, minSalary, maxSalary, salaryCurrency,
    sources, searchFrequencyHours, isActive, excludeClearanceJobs,
    aiInstructions, requirementLevel,
  } = parsed.data;

  if (jobTitles.filter(Boolean).length === 0) {
    return NextResponse.json({ error: "Name and at least one job title required" }, { status: 400 });
  }

  const result = await db.insert(searchConfigs).values({
    userId: auth.userId,
    name,
    isActive: isActive !== false,
    jobTitles: jobTitles.filter(Boolean),
    locations: locations || [],
    workTypes: workTypes || [],
    keywords: keywords || [],
    excludedKeywords: excludedKeywords || [],
    minSalary: minSalary ?? null,
    maxSalary: maxSalary ?? null,
    salaryCurrency: salaryCurrency ? salaryCurrency.toUpperCase() : "USD",
    sources: sources || { himalayas: true, jsearch: true, weworkremotely: true },
    excludeClearanceJobs: excludeClearanceJobs !== false,
    aiInstructions: aiInstructions || null,
    requirementLevel: requirementLevel ?? "balanced",
    searchFrequencyHours: searchFrequencyHours || 12,
  });
  const insertId = Number(result[0].insertId);

  return NextResponse.json({ id: insertId }, { status: 201 });
}
