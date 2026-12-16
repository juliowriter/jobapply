import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { jobTitleGroups } from "@/lib/schema";
import { eq, like } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("status" in auth) return auth;

  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  const excludeParam = req.nextUrl.searchParams.get("exclude") || "";
  const excludeTitles = excludeParam
    .split("\n")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  // Find titles matching the query
  const matchingTitles = await db
    .select({ groupName: jobTitleGroups.groupName, title: jobTitleGroups.title })
    .from(jobTitleGroups)
    .where(like(jobTitleGroups.title, `%${q}%`))
    .limit(10);

  if (matchingTitles.length === 0) {
    return NextResponse.json({ suggestions: [] });
  }

  // Get unique group names from matches
  const groupNames = Array.from(new Set(matchingTitles.map((t) => t.groupName)));

  // Fetch all titles from those groups
  const allRelated: { title: string; group: string }[] = [];
  for (const groupName of groupNames) {
    const groupTitles = await db
      .select({ title: jobTitleGroups.title })
      .from(jobTitleGroups)
      .where(eq(jobTitleGroups.groupName, groupName));

    for (const t of groupTitles) {
      if (!excludeTitles.includes(t.title.toLowerCase())) {
        allRelated.push({ title: t.title, group: groupName });
      }
    }
  }

  // Deduplicate and limit
  const seen = new Set<string>();
  const suggestions = allRelated.filter((s) => {
    const key = s.title.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 50);

  return NextResponse.json({ suggestions });
}
