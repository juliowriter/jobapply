import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { addCredits } from "@/lib/credits";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

export async function POST(req: NextRequest) {
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not configured; rejecting webhook");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status === "paid") {
      const userId = parseInt(session.metadata?.userId || "0");
      const credits = parseInt(session.metadata?.credits || "0");

      if (userId && credits) {
        try {
          await addCredits(
            userId,
            credits,
            "purchase",
            `Purchased ${credits} credits`,
            session.id
          );
          console.log(`Credits added: ${credits} to user ${userId} (session ${session.id})`);
        } catch (err) {
          console.error("Failed to add credits:", err);
          return NextResponse.json({ error: "Credit processing failed" }, { status: 500 });
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
