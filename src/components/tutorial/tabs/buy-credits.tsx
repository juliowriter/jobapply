"use client";

import { CreditCard, Coins, ShoppingCart, Lightbulb, CheckCircle2, AlertCircle, Receipt } from "lucide-react";
import { useCreditRates } from "@/hooks/use-credit-rates";

export function BuyCreditsTab() {
  const { getRateCredits, getSearchRange } = useCreditRates();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-primary" />
          Buy Credits
        </h2>
        <p className="text-muted-foreground mt-1">
          When you need more credits, you can purchase them securely through Stripe. Choose from four plans designed for different job search intensities.
        </p>
      </div>

      {/* How to Buy */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-primary" />
          How to Purchase Credits
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Navigate to <strong>Credits</strong> in the sidebar</li>
          <li>Your current credit balance is displayed at the top</li>
          <li>Scroll down to the <strong>Buy Credits</strong> section</li>
          <li>Choose one of the four plans</li>
          <li>Click the <strong>&quot;Buy&quot;</strong> button on your chosen plan</li>
          <li>You&apos;ll be redirected to <strong>Stripe&apos;s secure checkout</strong></li>
          <li>Complete the payment with your credit or debit card</li>
          <li>Credits are added to your account instantly after payment</li>
        </ol>
      </section>

      {/* Plans */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Available Plans</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border p-4 space-y-1">
            <p className="font-semibold text-base">Job Explorer</p>
            <p className="text-2xl font-bold text-primary">100 <span className="text-sm font-normal text-muted-foreground">credits</span></p>
            <p className="text-sm text-muted-foreground">Great for getting started with a few searches and resumes.</p>
          </div>
          <div className="rounded-lg border p-4 space-y-1">
            <p className="font-semibold text-base">Job Hunter</p>
            <p className="text-2xl font-bold text-primary">300 <span className="text-sm font-normal text-muted-foreground">credits</span></p>
            <p className="text-sm text-muted-foreground">For active job seekers running regular searches.</p>
          </div>
          <div className="rounded-lg border p-4 space-y-1">
            <p className="font-semibold text-base">Job Crusher</p>
            <p className="text-2xl font-bold text-primary">700 <span className="text-sm font-normal text-muted-foreground">credits</span></p>
            <p className="text-sm text-muted-foreground">For intensive job searches across multiple roles.</p>
          </div>
          <div className="rounded-lg border p-4 space-y-1">
            <p className="font-semibold text-base">Offer Magnet</p>
            <p className="text-2xl font-bold text-primary">1,500 <span className="text-sm font-normal text-muted-foreground">credits</span></p>
            <p className="text-sm text-muted-foreground">Maximum value for power users — best price per credit.</p>
          </div>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Larger plans offer better value per credit. If you&apos;re actively job hunting, the Job Crusher or Offer Magnet plans give you the most bang for your buck.
          </span>
        </div>
      </section>

      {/* Credit Costs Reference */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          What Credits Cost
        </h3>
        <p className="text-sm text-muted-foreground">
          Here&apos;s a quick reference for how credits are used:
        </p>
        <div className="rounded-lg border bg-slate-50 p-4">
          <table className="text-sm w-full">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="pb-2 font-medium">Action</th>
                <th className="pb-2 font-medium text-right">Credits</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              <tr><td className="py-1.5">Generate Resume</td><td className="py-1.5 text-right font-semibold">{getRateCredits("resume")}</td></tr>
              <tr><td className="py-1.5">Generate Cover Letter</td><td className="py-1.5 text-right font-semibold">{getRateCredits("cover_letter")}</td></tr>
              <tr><td className="py-1.5">Job Search</td><td className="py-1.5 text-right font-semibold">{getSearchRange()}</td></tr>
              <tr><td className="py-1.5">Import Job via URL</td><td className="py-1.5 text-right font-semibold">{getRateCredits("url_import")}</td></tr>
              <tr><td className="py-1.5">Import Job via File</td><td className="py-1.5 text-right font-semibold">{getRateCredits("url_import")}</td></tr>
              <tr><td className="py-1.5">Import Resume to Profile</td><td className="py-1.5 text-right font-semibold">{getRateCredits("resume_import")}</td></tr>
              <tr><td className="py-1.5">Add Job Manually</td><td className="py-1.5 text-right font-semibold text-green-600">Free</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Transaction History */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" />
          Transaction History
        </h3>
        <p className="text-sm text-muted-foreground">
          At the bottom of the Credits page, you&apos;ll find your complete <strong>transaction history</strong> showing:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Purchases</strong> — All credit plan purchases with amounts and dates</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Usage</strong> — Every action that consumed credits (resume generation, searches, imports)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Bonuses</strong> — Free credits from signup and referrals</span>
          </li>
        </ul>
      </section>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Payment security:</strong> All payments are processed through Stripe, a PCI-compliant payment processor. JobApply never sees or stores your card details.
        </span>
      </div>
    </div>
  );
}
