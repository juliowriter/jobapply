"use client";

import { Search, Plus, Lightbulb, CheckCircle2, Brain } from "lucide-react";

export function ConfigureSearchTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Search className="h-6 w-6 text-primary" />
          Configure Your Search
        </h2>
        <p className="text-muted-foreground mt-1">
          Search configurations define what jobs to look for. You can create multiple configs for different types of roles, and each one can have its own criteria and AI instructions.
        </p>
      </div>

      {/* Navigate */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Getting Started</h3>
        <p className="text-sm text-muted-foreground">
          Navigate to <strong>Search Configs</strong> in the sidebar to manage your search configurations.
        </p>
      </section>

      {/* Create New */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Plus className="h-5 w-5 text-primary" />
          Creating a New Search Config
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Click the <strong>&quot;New Config&quot;</strong> button</li>
          <li>Give your config a <strong>name</strong> (e.g., &quot;Frontend Remote Jobs&quot;, &quot;Full Stack NYC&quot;)</li>
          <li>Fill in the search parameters (described below)</li>
          <li>Click <strong>&quot;Create&quot;</strong> to save your configuration</li>
        </ol>
      </section>

      {/* Job Titles */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Job Titles</h3>
        <p className="text-sm text-muted-foreground">
          Add one or more job titles to search for. The system will search multiple job platforms for these titles.
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Type a job title and press Enter or click the add button</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>The system provides <strong>title suggestions</strong> as you type — click one to add it quickly</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Add variations of your target role (e.g., &quot;React Developer&quot;, &quot;Frontend Engineer&quot;, &quot;UI Developer&quot;)</span>
          </li>
        </ul>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Be specific with your titles. &quot;React Developer&quot; will give better results than just &quot;Developer&quot;. Add 2-4 variations to cast a wider net while staying relevant.
          </span>
        </div>
      </section>

      {/* Location & Work Type */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Location &amp; Work Type</h3>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Location</strong> — Enter your preferred location (e.g., &quot;New York, NY&quot;, &quot;San Francisco&quot;, &quot;Remote&quot;). This is used by job sources to filter results and by the AI to evaluate relevance.</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Work Type</strong> — Select your preference: Remote, Hybrid, On-site, or Any. The system will filter out jobs that don&apos;t match your preference (e.g., on-site jobs in a different city will be rejected).</span>
          </li>
        </ul>
      </section>

      {/* Keywords */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Include &amp; Exclude Keywords</h3>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Include Keywords</strong> — Jobs must contain at least one of these terms to rank highly (e.g., &quot;TypeScript&quot;, &quot;startup&quot;). These boost the match score.</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Exclude Keywords</strong> — Jobs containing these terms will be penalized or rejected (e.g., &quot;senior&quot;, &quot;lead&quot;, &quot;clearance&quot;). Use this to filter out unwanted results.</span>
          </li>
        </ul>
      </section>

      {/* Exclude Clearance */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Exclude Clearance/Citizenship Jobs</h3>
        <p className="text-sm text-muted-foreground">
          Toggle this option to automatically reject jobs that require security clearance or specific citizenship. This is especially useful if you&apos;re not eligible for such positions. When enabled, the hard filter layer will remove these jobs before they even reach the scoring stage.
        </p>
      </section>

      {/* AI Instructions */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary" />
          AI Instructions (Advanced)
        </h3>
        <p className="text-sm text-muted-foreground">
          This optional field lets you give custom instructions to the AI that evaluates your job results. The AI reads these instructions when deciding whether a job is a good match for you.
        </p>
        <div className="rounded-lg border bg-slate-50 p-3 text-sm space-y-2">
          <p className="font-medium">Examples of AI Instructions:</p>
          <ul className="space-y-1 text-muted-foreground ml-4 list-disc">
            <li>&quot;I prefer startups and small companies over large corporations&quot;</li>
            <li>&quot;Reject any job that requires more than 10 years of experience&quot;</li>
            <li>&quot;I&apos;m looking for jobs that offer equity or stock options&quot;</li>
            <li>&quot;Prioritize jobs with salary range above $150k&quot;</li>
            <li>&quot;I don&apos;t want consulting or contracting positions&quot;</li>
          </ul>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> AI Instructions are per search config, so you can have different preferences for different types of roles. Be clear and specific — the AI follows your instructions literally.
          </span>
        </div>
      </section>

      {/* Multiple Configs */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Managing Multiple Configs</h3>
        <p className="text-sm text-muted-foreground">
          You can create as many search configurations as you need. This is useful if you&apos;re exploring different career paths or targeting different types of roles.
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Edit</strong> — Click on any config to modify its settings</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Delete</strong> — Remove configs you no longer need</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Run Search</strong> — Each config can be run independently from the Job Listings page</span>
          </li>
        </ul>
      </section>

      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Next step:</strong> Once your search config is ready, head to <strong>Job Listings</strong> and click <strong>&quot;Run Search&quot;</strong> to find matching jobs!
        </span>
      </div>
    </div>
  );
}
