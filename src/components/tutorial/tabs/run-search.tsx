"use client";

import { Play, Lightbulb, CheckCircle2, AlertCircle, Loader2, Coins } from "lucide-react";
import { useCreditRates } from "@/hooks/use-credit-rates";

export function RunSearchTab() {
  const { tiers, getRateCredits } = useCreditRates();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Play className="h-6 w-6 text-primary" />
          Run a Search
        </h2>
        <p className="text-muted-foreground mt-1">
          Once you have a search configuration set up, running a search will scan multiple job platforms, filter and score the results using AI, and present you with matched job listings.
        </p>
      </div>

      {/* How to Run */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">How to Run a Search</h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Navigate to <strong>Job Listings</strong> in the sidebar</li>
          <li>Click the <strong>&quot;Run Search&quot;</strong> dropdown button at the top of the page</li>
          <li>Select the <strong>search configuration</strong> you want to run from the dropdown list</li>
          <li>The search will begin immediately</li>
        </ol>
      </section>

      {/* Progress */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Loader2 className="h-5 w-5 text-primary" />
          Search Progress
        </h3>
        <p className="text-sm text-muted-foreground">
          While the search runs, you&apos;ll see a 4-step progress bar showing what&apos;s happening:
        </p>
        <div className="rounded-lg border bg-slate-50 p-4 space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">1</span>
            <span><strong>Searching Sources</strong> — Querying job platforms for matching positions</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">2</span>
            <span><strong>Filtering Results</strong> — Applying hard filters (clearance, wrong fields) and keyword scoring</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">3</span>
            <span><strong>AI Evaluation</strong> — The AI Judge reviews each remaining job for relevance to your profile</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">4</span>
            <span><strong>Saving Jobs</strong> — Storing results and removing duplicates</span>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Once complete, you&apos;ll be automatically redirected to the Job Listings page where you can browse your results.
        </p>
      </section>

      {/* Credit Cost */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          Search Credit Costs
        </h3>
        <p className="text-sm text-muted-foreground">
          Searches use a tiered credit system based on how many <strong>new jobs match your profile</strong>. Jobs you already have and jobs the AI filters out don&apos;t count:
        </p>
        <div className="rounded-lg border bg-slate-50 p-4">
          <table className="text-sm w-full">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="pb-2 font-medium">New Matching Jobs</th>
                <th className="pb-2 font-medium">Credits Used</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tiers.map((tier, i) => (
                <tr key={i}>
                  <td className="py-1.5">{tier.minJobs} - {tier.maxJobs ?? "100+"} jobs</td>
                  <td className={`py-1.5${tier.credits === 0 ? " font-semibold text-green-600" : ""}`}>
                    {tier.credits === 0 ? "0 credits (free)" : `${tier.credits} credit${tier.credits !== 1 ? "s" : ""}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            You need at least <strong>{getRateCredits("job_search")} credits</strong> to start a search (this is a pre-check). The actual cost is determined after the search completes based on how many new jobs match. If fewer than {tiers.find((t) => t.credits > 0)?.minJobs ?? 3} match, the search is completely free.
          </span>
        </div>
      </section>

      {/* How Filtering Works */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">How the 3-Layer Filtering Works</h3>
        <p className="text-sm text-muted-foreground">
          JobApply uses a sophisticated 3-layer filtering pipeline to ensure you only see relevant jobs:
        </p>
        <ol className="list-decimal list-inside space-y-3 text-sm ml-2">
          <li>
            <strong>Hard Filters</strong> — Immediately rejects jobs requiring security clearance (if enabled), wrong engineering fields, and non-tech roles. This is based on your search config settings.
          </li>
          <li>
            <strong>Keyword Scoring</strong> — Each remaining job gets a 0-100 score based on: your skills (40%), seniority match (25%), work type (15%), keywords (10%), and recency (10%). Jobs scoring below 20 are auto-hidden.
          </li>
          <li>
            <strong>AI Judge</strong> — An AI evaluates remaining jobs using your profile, skills, experience, and any custom AI Instructions you&apos;ve set. It decides whether each job is a good match and provides reasoning.
          </li>
        </ol>
      </section>

      {/* Tips */}
      <section className="space-y-3">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p><strong>Tips for Better Results:</strong></p>
            <ul className="list-disc ml-4 space-y-1">
              <li>Run searches regularly — new jobs are posted daily</li>
              <li>The system automatically deduplicates — running the same search again won&apos;t create duplicate listings</li>
              <li>If no results are found, check if your search config is too restrictive — try broader job titles or fewer exclude keywords</li>
              <li>Dismiss jobs you&apos;re not interested in (see &quot;Discard Job Listings&quot; tab) to improve future AI evaluations</li>
            </ul>
          </div>
        </div>
      </section>

      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Next step:</strong> After your search completes, check out the <strong>&quot;Check Job Listings&quot;</strong> tab to learn how to browse and act on your results.
        </span>
      </div>
    </div>
  );
}
