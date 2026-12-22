import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { runSearchBackground, isSearchActive, claimSearchSlot } from "@/services/job-search";
import { checkCredits, getCreditCost } from "@/lib/credits";
import { db } from "@/lib/db";
import { searchConfigs } from "@/lib/schema";
import { eq, and, or, ne, isNull } from "drizzle-orm";
import { z } from "zod";
import { parseBody, zId } from "@/lib/validate";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const parsed = await parseBody(req, z.object({ searchConfigId: zId }));
    if ("error" in parsed) return parsed.error;
    const { searchConfigId } = parsed.data;

    // Pre-check: user must have enough credits for max possible cost
    const maxSearchCost = await getCreditCost("job_search");
    const creditCheck = await checkCredits(auth.userId, maxSearchCost);
    if (creditCheck.blocked) {
      return NextResponse.json(
        { error: creditCheck.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
        { status: 403 }
      );
    }
    if (!creditCheck.sufficient) {
      return NextResponse.json(
        { error: `Insufficient credits. Need up to ${maxSearchCost}, have ${creditCheck.currentBalance}` },
        { status: 402 }
      );
    }

    const configId = searchConfigId;
    const [config] = await db
      .select({ id: searchConfigs.id, searchStatus: searchConfigs.searchStatus })
      .from(searchConfigs)
      .where(and(eq(searchConfigs.id, configId), eq(searchConfigs.userId, auth.userId)))
      .limit(1);

    if (!config) {
      return NextResponse.json({ error: "Search config not found" }, { status: 404 });
    }

    if (isSearchActive(configId)) {
      return NextResponse.json({ error: "Search already running", status: "running", searchConfigId }, { status: 409 });
    }

    // Atomically claim the config: only one request can flip it to "running".
    // A DB status of "running" with no live search in this process means the
    // previous run was interrupted by a restart, so it may be reclaimed.
    const isStale = config.searchStatus === "running";
    const [claim] = await db
      .update(searchConfigs)
      .set({ searchStatus: "running", searchResult: null })
      .where(and(
        eq(searchConfigs.id, configId),
        eq(searchConfigs.userId, auth.userId),
        isStale
          ? eq(searchConfigs.searchStatus, "running")
          : or(isNull(searchConfigs.searchStatus), ne(searchConfigs.searchStatus, "running")),
      ));

    // Reclaiming a stale "running" row may change nothing (affectedRows 0); there
    // the synchronous in-process slot is what guarantees a single winner.
    if ((!isStale && Number(claim.affectedRows) !== 1) || !claimSearchSlot(configId)) {
      return NextResponse.json({ error: "Search already running", status: "running", searchConfigId }, { status: 409 });
    }

    // Fire and forget — search runs in background on the Node.js event loop
    runSearchBackground(configId, auth.userId, !!creditCheck.isAdmin).catch((err) => {
      console.error(`Background search failed for config ${configId}:`, err);
    });

    return NextResponse.json({ status: "started", searchConfigId });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Search failed to start. Please try again." },
      { status: 500 }
    );
  }
}

// DELETE: Acknowledge/clear search result
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchConfigId } = await req.json();
    if (!searchConfigId) {
      return NextResponse.json({ error: "searchConfigId required" }, { status: 400 });
    }

    await db
      .update(searchConfigs)
      .set({ searchStatus: null, searchResult: null })
      .where(and(eq(searchConfigs.id, searchConfigId), eq(searchConfigs.userId, auth.userId)));

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to clear search result" }, { status: 500 });
  }
}
