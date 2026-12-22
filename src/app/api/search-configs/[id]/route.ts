import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { searchConfigs } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";
import { z } from "zod";
import { parseBody, parseId, zBool } from "@/lib/validate";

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
};

const UpdateSearchConfigSchema = z.object(SearchConfigFields).partial();

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [config] = await db
    .select()
    .from(searchConfigs)
    .where(and(eq(searchConfigs.id, id), eq(searchConfigs.userId, auth.userId)))
    .limit(1);

  if (!config) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    ...config,
    jobTitles: parseJson(config.jobTitles, []),
    locations: parseJson(config.locations, []),
    workTypes: parseJson(config.workTypes, []),
    keywords: parseJson(config.keywords, []),
    excludedKeywords: parseJson(config.excludedKeywords, []),
    sources: parseJson(config.sources, {}),
  });
}

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = await parseBody(req, UpdateSearchConfigSchema);
  if ("error" in parsed) return parsed.error;
  const d = parsed.data;

  // Only provided, validated fields are updated (the UI's toggle sends the whole
  // config object back; server-only fields like searchStatus are stripped)
  const update: Partial<typeof searchConfigs.$inferInsert> = {};
  if (d.name !== undefined) update.name = d.name;
  if (d.jobTitles !== undefined) {
    const titles = d.jobTitles.filter(Boolean);
    if (titles.length === 0) {
      return NextResponse.json({ error: "At least one job title required" }, { status: 400 });
    }
    update.jobTitles = titles;
  }
  if (d.locations !== undefined) update.locations = d.locations;
  if (d.workTypes !== undefined) update.workTypes = d.workTypes;
  if (d.keywords !== undefined) update.keywords = d.keywords;
  if (d.excludedKeywords !== undefined) update.excludedKeywords = d.excludedKeywords;
  if (d.minSalary !== undefined) update.minSalary = d.minSalary;
  if (d.maxSalary !== undefined) update.maxSalary = d.maxSalary;
  if (d.salaryCurrency) update.salaryCurrency = d.salaryCurrency.toUpperCase();
  if (d.sources !== undefined) update.sources = d.sources;
  if (d.searchFrequencyHours !== undefined) update.searchFrequencyHours = d.searchFrequencyHours;
  if (d.isActive !== undefined) update.isActive = d.isActive;
  if (d.excludeClearanceJobs !== undefined) update.excludeClearanceJobs = d.excludeClearanceJobs;
  if (d.aiInstructions !== undefined) update.aiInstructions = d.aiInstructions || null;

  // A changed query hasn't been searched yet, so the next run must not use the
  // narrow "since last search" window. (The UI re-sends unchanged fields.)
  if (d.jobTitles !== undefined || d.locations !== undefined || d.workTypes !== undefined) {
    const [current] = await db
      .select({ jobTitles: searchConfigs.jobTitles, locations: searchConfigs.locations, workTypes: searchConfigs.workTypes })
      .from(searchConfigs)
      .where(and(eq(searchConfigs.id, id), eq(searchConfigs.userId, auth.userId)))
      .limit(1);
    const changed = (next: unknown, prev: unknown) =>
      next !== undefined && JSON.stringify(next ?? []) !== JSON.stringify(parseJson(prev, []));
    if (current && (
      changed(update.jobTitles, current.jobTitles) ||
      changed(update.locations, current.locations) ||
      changed(update.workTypes, current.workTypes)
    )) {
      update.lastSearchedAt = null;
    }
  }

  if (Object.keys(update).length > 0) {
    await db
      .update(searchConfigs)
      .set(update)
      .where(and(eq(searchConfigs.id, id), eq(searchConfigs.userId, auth.userId)));
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db
    .delete(searchConfigs)
    .where(and(eq(searchConfigs.id, id), eq(searchConfigs.userId, auth.userId)));

  return NextResponse.json({ success: true });
}
