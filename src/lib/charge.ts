import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { AIOutputError } from "@/lib/ai";
import { addCredits, checkCredits, deductCredits, getCreditCost } from "@/lib/credits";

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
  const cost = await getCreditCost(rateKey);
  const check = await checkCredits(userId, cost);
  if (check.blocked) {
    return NextResponse.json(
      { error: check.blockReason || "Account blocked. Contact support@tayon.ai", blocked: true },
      { status: 403 },
    );
  }
  if (!check.sufficient) {
    return NextResponse.json(
      { error: `Insufficient credits. Need ${cost}, have ${check.currentBalance}` },
      { status: 402 },
    );
  }

  const charged = !check.isAdmin && cost > 0;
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
      return NextResponse.json({ error: err.message + note }, { status: 502 });
    }
    const busy = err instanceof Anthropic.APIConnectionError ||
      (err instanceof Anthropic.APIError && (err.status === 429 || (err.status ?? 0) >= 500));
    return busy
      ? NextResponse.json({ error: "The AI service is temporarily busy. Please try again in a minute." + note }, { status: 503 })
      : NextResponse.json({ error: `${label} failed. Please try again.${note}` }, { status: 500 });
  }
}
