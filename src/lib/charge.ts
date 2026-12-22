import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { AIOutputError } from "@/lib/ai";
import { addCredits, checkCredits, deductCredits, getCreditCost } from "@/lib/credits";

/** Whether the user may run a paid action; call it before any expensive preparation. */
export async function checkAffordable(
  userId: number, rateKey: string,
): Promise<{ refusal: NextResponse | null; cost: number; isAdmin: boolean }> {
  const cost = await getCreditCost(rateKey);
  const check = await checkCredits(userId, cost);
  let refusal: NextResponse | null = null;
  if (check.blocked) {
    refusal = NextResponse.json(
      { error: check.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
      { status: 403 },
    );
  } else if (!check.sufficient) {
    refusal = NextResponse.json(
      { error: `Insufficient credits. Need ${cost}, have ${check.currentBalance}` },
      { status: 402 },
    );
  }
  return { refusal, cost, isAdmin: check.isAdmin };
}

/**
 * Charge for an AI action, run it, and refund if it fails for any reason.
 * `label` is what the user sees in their credit history.
 */
export async function runCharged(
  userId: number,
  rateKey: string,
  label: string,
  action: () => Promise<Record<string, unknown>>,
): Promise<NextResponse> {
  const { refusal, cost, isAdmin } = await checkAffordable(userId, rateKey);
  if (refusal) return refusal;

  const charged = !isAdmin && cost > 0;
  if (charged) {
    const deduction = await deductCredits(userId, cost, label);
    if (!deduction.success) return NextResponse.json({ error: deduction.error }, { status: 402 });
  }

  try {
    return NextResponse.json(await action());
  } catch (err) {
    console.error(`${label} error:`, err);
    let note = "";
    if (charged) {
      try {
        await addCredits(userId, cost, "refund", `Refund: ${label} failed`);
        note = " Your credits have been refunded.";
      } catch (refundErr) {
        console.error("Credit refund failed:", refundErr);
      }
    }
    if (err instanceof AIOutputError) {
      return NextResponse.json({ error: err.message + note }, { status: 422 });
    }
    const busy = err instanceof Anthropic.APIConnectionError ||
      (err instanceof Anthropic.APIError && (err.status === 429 || (err.status ?? 0) >= 500));
    return busy
      ? NextResponse.json({ error: "The AI service is temporarily busy. Please try again in a minute." + note }, { status: 503 })
      : NextResponse.json({ error: `${label} failed. Please try again.${note}` }, { status: 500 });
  }
}
