"use client";

import { XCircle, Brain, Lightbulb, CheckCircle2, AlertCircle } from "lucide-react";

export function DiscardListingsTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <XCircle className="h-6 w-6 text-primary" />
          Discard Job Listings
        </h2>
        <p className="text-muted-foreground mt-1">
          Dismissing jobs you&apos;re not interested in is one of the most powerful features in JobApply. It teaches the AI what you don&apos;t want, making future search results significantly more accurate.
        </p>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 flex gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Why this matters:</strong> Every time you dismiss a job with a reason, that feedback is sent to the AI Judge in your next search. Over time, the AI learns your preferences and filters out similar jobs automatically.
        </span>
      </div>

      {/* How to Dismiss */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">How to Dismiss a Job</h3>
        <p className="text-sm text-muted-foreground">
          You can dismiss jobs from two places:
        </p>

        <div className="space-y-3 ml-2">
          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-semibold">From the Job Listings Page</p>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground ml-2">
              <li>Find the job you want to dismiss in the listings</li>
              <li>Click the <strong>dismiss (X) button</strong> on the job card</li>
              <li>A dropdown appears with dismissal reasons</li>
              <li>Select the reason that best explains why you&apos;re not interested</li>
              <li>The job disappears from your main list</li>
            </ol>
          </div>

          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-semibold">From the Job Detail Page</p>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground ml-2">
              <li>Open any job by clicking on it</li>
              <li>After reviewing the full description, click the <strong>&quot;Dismiss&quot;</strong> button</li>
              <li>Select your reason from the dropdown</li>
              <li>You&apos;ll be returned to the listings</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Dismissal Reasons */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Dismissal Reasons</h3>
        <p className="text-sm text-muted-foreground">
          When dismissing a job, choose the most accurate reason:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Wrong Role</strong> — The job title or responsibilities don&apos;t match what you&apos;re looking for</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Wrong Location</strong> — The job requires on-site work in a location you can&apos;t commute to</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Too Senior</strong> — The job requires more experience or responsibility than you&apos;re targeting</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Too Junior</strong> — The job is below your current experience level</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Low Pay</strong> — The compensation doesn&apos;t meet your expectations</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Bad Company</strong> — You don&apos;t want to work for this particular company</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Other</strong> — Any other reason not listed above</span>
          </li>
        </ul>
      </section>

      {/* Auto-Learn */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary" />
          How Auto-Learn Works
        </h3>
        <p className="text-sm text-muted-foreground">
          JobApply&apos;s Auto-Learn system uses your dismissal history to improve future search results:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>When you run a new search, the system collects your <strong>50 most recent dismissal reasons</strong></li>
          <li>These reasons are <strong>deduplicated</strong> and grouped by category</li>
          <li>The AI Judge receives this history as part of its evaluation prompt</li>
          <li>The AI uses your dismissal patterns to reject similar jobs before they reach your list</li>
        </ol>
        <div className="rounded-lg border bg-slate-50 p-3 text-sm space-y-2">
          <p className="font-medium">Example:</p>
          <p className="text-muted-foreground">
            If you dismiss 5 consulting jobs with &quot;Wrong Role&quot;, the AI will learn to deprioritize consulting positions in future searches. If you dismiss several jobs from a specific company with &quot;Bad Company&quot;, it will avoid recommending that company.
          </p>
        </div>
      </section>

      {/* Tips */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
        <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p><strong>Tips for Better Results:</strong></p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Dismiss consistently — the more data the AI has, the better it filters</li>
            <li>Always pick the most accurate reason — this helps the AI understand your preferences precisely</li>
            <li>Don&apos;t ignore jobs you dislike — dismissing them actively improves your future results</li>
            <li>Combine with AI Instructions in your search config for even more precise filtering</li>
          </ul>
        </div>
      </div>

      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Key takeaway:</strong> The more you dismiss, the smarter your future searches become. Think of it as training your personal AI recruiter.
        </span>
      </div>
    </div>
  );
}
