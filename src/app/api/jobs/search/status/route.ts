import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { searchConfigs, searchRuns } from "@/lib/schema";
import { eq, and, desc } from "drizzle-orm";
import { parseJson } from "@/lib/json-parse";
import { isSearchActive } from "@/services/job-search";


export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const configId = req.nextUrl.searchParams.get("configId");
  const all = req.nextUrl.searchParams.get("all");

  try {
    if (all === "true") {
      // Return status for all user's configs
      const configs = await db
        .select({
          id: searchConfigs.id,
          name: searchConfigs.name,
          searchStatus: searchConfigs.searchStatus,
          searchResult: searchConfigs.searchResult,
          lastSearchedAt: searchConfigs.lastSearchedAt,
        })
        .from(searchConfigs)
        .where(eq(searchConfigs.userId, auth.userId));

      const results = [];
      for (const config of configs) {
        const status = await getConfigStatus(config);
        results.push(status);
      }

      return NextResponse.json(results);
    }

    if (!configId) {
      return NextResponse.json({ error: "configId or all=true required" }, { status: 400 });
    }

    const [config] = await db
      .select({
        id: searchConfigs.id,
        name: searchConfigs.name,
        searchStatus: searchConfigs.searchStatus,
        searchResult: searchConfigs.searchResult,
        lastSearchedAt: searchConfigs.lastSearchedAt,
        userId: searchConfigs.userId,
      })
      .from(searchConfigs)
      .where(and(eq(searchConfigs.id, Number(configId)), eq(searchConfigs.userId, auth.userId)))
      .limit(1);

    if (!config) {
      return NextResponse.json({ error: "Config not found" }, { status: 404 });
    }

    const status = await getConfigStatus(config);
    return NextResponse.json(status);
  } catch (error) {
    console.error("Search status error:", error);
    return NextResponse.json({ error: "Failed to get status" }, { status: 500 });
  }
}

async function getConfigStatus(config: {
  id: number;
  name: string;
  searchStatus: string | null;
  searchResult: string | null;
  lastSearchedAt: Date | null;
}) {
  // Check for stale "running" status (stuck searches)
  if (config.searchStatus === "running") {
    // Get the most recent search_runs for this config to check if stale
    const recentRuns = await db
      .select()
      .from(searchRuns)
      .where(eq(searchRuns.searchConfigId, config.id))
      .orderBy(desc(searchRuns.startedAt))
      .limit(10);

    // Check if all runs are complete or if we've been running too long
    const runningRuns = recentRuns.filter((r) => r.status === "running");
    const latestStart = recentRuns.length > 0 ? new Date(recentRuns[0].startedAt).getTime() : 0;

    // Not running in this process → the server restarted mid-search. Searches
    // that are alive (or queued behind another search for the same user) are
    // never marked stale, no matter how long they take.
    if (!isSearchActive(config.id)) {
      // Stale — mark as failed
      await db
        .update(searchConfigs)
        .set({
          searchStatus: "failed",
          searchResult: JSON.stringify({ error: "Search was interrupted. Please run it again." }),
        })
        .where(eq(searchConfigs.id, config.id));

      return {
        configId: config.id,
        name: config.name,
        status: "failed",
        result: { error: "Search was interrupted. Please run it again." },
        sources: [],
      };
    }

    // Return current progress with per-source details
    const sources = recentRuns
      .filter((r) => latestStart > 0 && Math.abs(new Date(r.startedAt).getTime() - latestStart) < 5000)
      .map((r) => ({
        source: r.source,
        status: r.status,
        jobsFound: r.jobsFound,
        jobsNew: r.jobsNew,
      }));

    return {
      configId: config.id,
      name: config.name,
      status: "running",
      sources,
      runningCount: runningRuns.length,
    };
  }

  if (config.searchStatus === "completed" || config.searchStatus === "failed") {
    return {
      configId: config.id,
      name: config.name,
      status: config.searchStatus,
      result: parseJson(config.searchResult, null),
    };
  }

  // No search running or completed (idle)
  return {
    configId: config.id,
    name: config.name,
    status: "idle",
    lastSearchedAt: config.lastSearchedAt,
  };
}
