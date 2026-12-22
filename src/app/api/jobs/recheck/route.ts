import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkCredits } from "@/lib/credits";
import { rateLimit } from "@/lib/rate-limit";
import { getRecheckState, recheckJobs } from "@/services/job-search";

/** Progress of the last re-check since the app started. */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json(getRecheckState(auth.userId) ?? { status: "idle" });
}

/** Judge recent jobs again with the current profile. Free, so it is rate limited. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const account = await checkCredits(auth.userId, 0);
  if (account.blocked) {
    return NextResponse.json({ error: account.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true }, { status: 403 });
  }
  if (getRecheckState(auth.userId)?.status === "running") {
    return NextResponse.json({ error: "A re-check is already running" }, { status: 409 });
  }
  const limit = rateLimit(`recheck:${auth.userId}`, 1, 10 * 60 * 1000);
  if (!limit.ok) {
    const minutes = Math.ceil(limit.retryAfterSeconds / 60);
    return NextResponse.json({ error: `You can re-check again in ${minutes} minute${minutes === 1 ? "" : "s"}` }, { status: 429 });
  }

  void recheckJobs(auth.userId);
  return NextResponse.json({ status: "running" }, { status: 202 });
}
