"use client";

import { Gift, Share2, Users, Lightbulb, CheckCircle2, Copy } from "lucide-react";

export function GetFreeCreditsTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Gift className="h-6 w-6 text-primary" />
          Get Free Credits
        </h2>
        <p className="text-muted-foreground mt-1">
          JobApply gives you free credits when you sign up and offers an unlimited referral program to earn more. Share with friends and colleagues — you both benefit.
        </p>
      </div>

      {/* Signup Credits */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Signup Credits</h3>
        <p className="text-sm text-muted-foreground">
          When you create your account, you receive free credits to get started:
        </p>
        <div className="rounded-lg border bg-slate-50 p-4 space-y-2">
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 text-green-700 font-bold">25</span>
            <span><strong>Standard signup</strong> — 25 free credits</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 text-green-700 font-bold">50</span>
            <span><strong>Referred signup</strong> — 50 free credits (double!) when you sign up using someone&apos;s referral link</span>
          </div>
        </div>
      </section>

      {/* Referral Program */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Share2 className="h-5 w-5 text-primary" />
          Referral Program
        </h3>
        <p className="text-sm text-muted-foreground">
          The referral program is the best way to earn free credits. For every friend who signs up using your link:
        </p>
        <div className="rounded-lg border bg-green-50 border-green-200 p-4 space-y-3">
          <div className="flex items-center gap-3 text-sm text-green-800">
            <Gift className="h-5 w-5 shrink-0" />
            <span><strong>You</strong> get <strong>50 credits</strong> as a referral bonus</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-green-800">
            <Gift className="h-5 w-5 shrink-0" />
            <span><strong>Your friend</strong> gets <strong>50 credits</strong> (instead of 25) as a welcome bonus</span>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          There&apos;s no limit to how many friends you can refer — each one earns you 50 more credits!
        </p>
      </section>

      {/* How to Share */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">How to Share Your Referral Link</h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Navigate to <strong>Refer &amp; Earn</strong> in the sidebar</li>
          <li>You&apos;ll see your unique referral link displayed prominently at the top</li>
          <li>Click the <strong>copy button</strong> <Copy className="h-3.5 w-3.5 inline" /> to copy the link to your clipboard</li>
          <li>Share the link with friends using any of the provided options:</li>
        </ol>

        <div className="rounded-lg border bg-slate-50 p-4">
          <p className="text-sm font-medium mb-3">Quick Share Buttons:</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="text-green-600 font-medium">WhatsApp</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="text-blue-600 font-medium">Facebook</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="font-medium">X (Twitter)</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="text-blue-700 font-medium">LinkedIn</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="text-orange-600 font-medium">Reddit</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="text-green-500 font-medium">SMS</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2">
              <span className="text-gray-600 font-medium">Email</span>
            </div>
          </div>
        </div>
      </section>

      {/* Referral Dashboard */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Referral Dashboard
        </h3>
        <p className="text-sm text-muted-foreground">
          The Refer &amp; Earn page also shows your referral statistics:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Total referrals</strong> — How many friends signed up using your link</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Credits earned</strong> — Total credits you&apos;ve earned from referrals</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Referred friends list</strong> — Names of friends who joined (for your reference)</span>
          </li>
        </ul>
      </section>

      {/* Tips */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
        <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p><strong>Tips to Maximize Your Referrals:</strong></p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Share in <strong>job-seeking communities</strong> (LinkedIn groups, Reddit, Discord servers)</li>
            <li>Post on <strong>social media</strong> with your experience using JobApply</li>
            <li>Share directly with <strong>friends and colleagues</strong> who are job hunting</li>
            <li>Include it in your <strong>professional networks</strong> and forums</li>
            <li>Each referral earns you enough credits for <strong>10 resume generations</strong> — that&apos;s significant value for free!</li>
          </ul>
        </div>
      </div>

      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Remember:</strong> The referral program is a win-win. Your friends get double the starting credits (50 instead of 25), and you get 50 credits for each successful referral. Everyone benefits!
        </span>
      </div>
    </div>
  );
}
