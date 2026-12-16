import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { creditPlans } from "@/lib/schema";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { z } from "zod";
import { parseBody, zId } from "@/lib/validate";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, z.object({ planId: zId }));
  if ("error" in parsed) return parsed.error;
  const { planId } = parsed.data;

  const [plan] = await db
    .select()
    .from(creditPlans)
    .where(eq(creditPlans.id, planId))
    .limit(1);

  if (!plan || !plan.isActive) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://jobapply.tayon.ai";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: plan.priceCents,
          product_data: {
            name: `${plan.name} — ${plan.credits} Credits`,
            description: `${plan.credits} credits for JobApply`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      userId: String(auth.userId),
      planId: String(plan.id),
      credits: String(plan.credits),
    },
    success_url: `${appUrl}/dashboard/credits?success=1`,
    cancel_url: `${appUrl}/dashboard/credits?canceled=1`,
  });

  return NextResponse.json({ url: session.url });
}
