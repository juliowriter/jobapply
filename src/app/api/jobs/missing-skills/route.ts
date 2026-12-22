import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { jobListings, skills } from "@/lib/schema";
import { parseJson } from "@/lib/json-parse";
import { countMissingSkills, type JobRequirement } from "@/services/job-search/job-rules";
import { RECHECK_DAYS } from "@/services/job-search/ai-judge";

/** Must-haves of recent jobs, shown or hidden, that the profile doesn't cover. */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const [jobs, mine] = await Promise.all([
    db.select({ requirements: jobListings.requirements }).from(jobListings).where(and(
      eq(jobListings.userId, auth.userId),
      isNotNull(jobListings.requirements),
      isNull(jobListings.dismissReason),
      gt(jobListings.discoveredAt, new Date(Date.now() - RECHECK_DAYS * 86_400_000)),
    )),
    db.select({ name: skills.name }).from(skills).where(eq(skills.userId, auth.userId)),
  ]);
  const lists = jobs.map((j) => parseJson<JobRequirement[]>(j.requirements, []));
  return NextResponse.json({ skills: countMissingSkills(lists, mine.map((s) => s.name)).slice(0, 15) });
}
