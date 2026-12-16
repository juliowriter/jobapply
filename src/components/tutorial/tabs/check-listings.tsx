"use client";

import { List, Filter, Eye, FileText, PenLine, Lightbulb, CheckCircle2, AlertCircle, Plus, ExternalLink } from "lucide-react";
import { useCreditRates } from "@/hooks/use-credit-rates";

export function CheckListingsTab() {
  const { getRateCredits } = useCreditRates();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <List className="h-6 w-6 text-primary" />
          Check Job Listings
        </h2>
        <p className="text-muted-foreground mt-1">
          The Job Listings page is your central hub for browsing, filtering, and acting on discovered jobs. Here you can review matches, generate tailored documents, and track your applications.
        </p>
      </div>

      {/* Browsing */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Browsing Your Jobs</h3>
        <p className="text-sm text-muted-foreground">
          Navigate to <strong>Job Listings</strong> in the sidebar. You&apos;ll see a list of all discovered jobs from your searches, sorted by recency.
        </p>
        <p className="text-sm text-muted-foreground">
          Each job card shows:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Job title</strong> and <strong>company name</strong></span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Location</strong> and <strong>work type</strong> (Remote, Hybrid, On-site)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Source</strong> — Which platform the job was found on (e.g., Indeed, Remotive, WeWorkRemotely)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Match score</strong> — Color-coded: <span className="text-green-600 font-semibold">green (70+)</span>, <span className="text-yellow-600 font-semibold">yellow (40-69)</span>, <span className="text-red-600 font-semibold">red (&lt;40)</span></span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>AI reasoning</strong> — Shows why the AI matched this job (prefixed with [AI])</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Application status</strong> — If you&apos;ve already started tracking this job (e.g., &quot;Interested&quot;, &quot;Applied&quot;)</span>
          </li>
        </ul>
      </section>

      {/* Filters */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Filter className="h-5 w-5 text-primary" />
          Filtering Jobs
        </h3>
        <p className="text-sm text-muted-foreground">
          Use the filter buttons at the top of the page to narrow down your job list:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Manual</strong> — Show only jobs you added manually (via URL, file upload, or manual entry)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Interested</strong> — Show only jobs you&apos;ve marked as &quot;Interested&quot; (jobs with an application record)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Applied</strong> — Show only jobs you&apos;ve marked as &quot;Applied&quot;</span>
          </li>
        </ul>
      </section>

      {/* Job Detail */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Eye className="h-5 w-5 text-primary" />
          Viewing Job Details
        </h3>
        <p className="text-sm text-muted-foreground">
          Click on any job card to open the full job detail page. Here you&apos;ll find:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Full job description</strong> with formatted HTML content</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Company information</strong> and location details</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Salary range</strong> (when available)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Apply link</strong> — Opens the original job posting in a new tab</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Match score</strong> and <strong>AI evaluation reasoning</strong></span>
          </li>
        </ul>
      </section>

      {/* Generate Documents */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          Generating Tailored Documents
        </h3>
        <p className="text-sm text-muted-foreground">
          From the job detail page, you can generate AI-tailored documents specifically for that job:
        </p>
        <div className="space-y-4 ml-2">
          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-semibold flex items-center gap-2">
              <PenLine className="h-4 w-4 text-primary" />
              Generate Resume ({getRateCredits("resume")} credits)
            </p>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground ml-2">
              <li>Click <strong>&quot;Generate Resume&quot;</strong> on the job detail page</li>
              <li>The AI analyzes the job description against your profile</li>
              <li>A progress bar shows: <em>Analyzing Job → Generating Content → Creating Document</em></li>
              <li>The AI creates an ATS-optimized resume tailored to this specific job</li>
              <li>You&apos;re redirected to the document viewer to review and edit</li>
            </ol>
          </div>
          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-semibold flex items-center gap-2">
              <PenLine className="h-4 w-4 text-primary" />
              Generate Cover Letter ({getRateCredits("cover_letter")} credits)
            </p>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground ml-2">
              <li>Click <strong>&quot;Generate Cover Letter&quot;</strong> on the job detail page</li>
              <li>The AI creates a personalized cover letter matching your experience to the job requirements</li>
              <li>Review and edit the generated letter before downloading</li>
            </ol>
          </div>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Both documents are generated using your <strong>profile data</strong> (skills, experience, education) and the <strong>job description</strong>. The more detailed your profile, the better the output.
          </span>
        </div>
      </section>

      {/* Mark as Applied */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Mark as Applied</h3>
        <p className="text-sm text-muted-foreground">
          After you apply to a job through the original posting link, click <strong>&quot;Mark as Applied&quot;</strong> on the job detail page. This:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Updates the application status to &quot;Applied&quot; with the date</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Shows an orange &quot;Applied&quot; badge on the job card in the listings</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Makes the job visible in the &quot;Applied&quot; filter</span>
          </li>
        </ul>
      </section>

      {/* Add Job Manually */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Plus className="h-5 w-5 text-primary" />
          Adding Jobs Manually
        </h3>
        <p className="text-sm text-muted-foreground">
          Found a job outside of JobApply? You can add it manually using three methods:
        </p>
        <div className="space-y-3 ml-2">
          <div className="rounded-lg border p-3 space-y-1">
            <p className="text-sm font-semibold flex items-center gap-2">
              <ExternalLink className="h-4 w-4 text-primary" />
              URL Mode ({getRateCredits("url_import")} credits)
            </p>
            <p className="text-sm text-muted-foreground">
              Paste the job posting URL → AI fetches the page and extracts all job details automatically (title, company, description, requirements).
            </p>
          </div>
          <div className="rounded-lg border p-3 space-y-1">
            <p className="text-sm font-semibold">Manual Mode (Free)</p>
            <p className="text-sm text-muted-foreground">
              Enter the job title and paste the description yourself. Company, location, and URL are optional. No credits needed.
            </p>
          </div>
          <div className="rounded-lg border p-3 space-y-1">
            <p className="text-sm font-semibold">File Upload ({getRateCredits("url_import")} credits)</p>
            <p className="text-sm text-muted-foreground">
              Upload a PDF or TXT file containing the job description → AI extracts the details. Max file size: 5MB.
            </p>
          </div>
        </div>
      </section>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
        <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Tip:</strong> Manually added jobs work with all features — you can generate resumes, cover letters, and track applications just like with searched jobs.
        </span>
      </div>
    </div>
  );
}
