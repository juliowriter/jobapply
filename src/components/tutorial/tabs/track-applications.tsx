"use client";

import { ClipboardList, ArrowRight, MessageSquare, Clock, Lightbulb, CheckCircle2 } from "lucide-react";

export function TrackApplicationsTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-primary" />
          Track Applications
        </h2>
        <p className="text-muted-foreground mt-1">
          The Applications page gives you a complete overview of your job application pipeline. Track every job from initial interest through to offer — never lose track of where you stand.
        </p>
      </div>

      {/* Overview */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Accessing Your Applications</h3>
        <p className="text-sm text-muted-foreground">
          Navigate to <strong>Applications</strong> in the sidebar. You&apos;ll see all your tracked applications with their current status.
        </p>
      </section>

      {/* Application Statuses */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <ArrowRight className="h-5 w-5 text-primary" />
          Application Pipeline (12 Statuses)
        </h3>
        <p className="text-sm text-muted-foreground">
          Each application progresses through a pipeline of statuses. You control which status each application is in:
        </p>
        <div className="rounded-lg border bg-slate-50 p-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-400 shrink-0" />
              <span><strong>Interested</strong> — You found a job worth exploring</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-300 shrink-0" />
              <span><strong>Reviewing</strong> — You&apos;re reviewing the job details</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-indigo-400 shrink-0" />
              <span><strong>Resume Generated</strong> — AI resume created for this job</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-yellow-400 shrink-0" />
              <span><strong>Applied</strong> — Application submitted to the company</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-orange-400 shrink-0" />
              <span><strong>Phone Screen</strong> — Initial phone interview scheduled or done</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-purple-400 shrink-0" />
              <span><strong>Technical Interview</strong> — Technical assessment stage</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-purple-500 shrink-0" />
              <span><strong>Onsite Interview</strong> — On-site or final-round interview</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-pink-400 shrink-0" />
              <span><strong>Final Interview</strong> — Last stage before decision</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-green-400 shrink-0" />
              <span><strong>Offer Received</strong> — You received a job offer</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-green-600 shrink-0" />
              <span><strong>Accepted</strong> — You accepted the offer</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-400 shrink-0" />
              <span><strong>Rejected</strong> — Application was not successful</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-gray-400 shrink-0" />
              <span><strong>Withdrawn</strong> — You withdrew your application</span>
            </div>
          </div>
        </div>
      </section>

      {/* Changing Status */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Changing Application Status</h3>
        <p className="text-sm text-muted-foreground">
          There are two ways to update an application&apos;s status:
        </p>
        <div className="space-y-3 ml-2">
          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-semibold">From the Applications List</p>
            <p className="text-sm text-muted-foreground">
              Each application card has a <strong>status dropdown</strong>. Click it and select the new status directly from the list. The change is saved instantly.
            </p>
          </div>
          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-semibold">From the Application Detail Page</p>
            <p className="text-sm text-muted-foreground">
              Click on any application to open its detail page. Use the <strong>status buttons</strong> to move the application to the next stage. All available status transitions are shown as buttons.
            </p>
          </div>
        </div>
      </section>

      {/* Filtering */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Filtering by Status</h3>
        <p className="text-sm text-muted-foreground">
          Use the status filter buttons at the top of the Applications page to see only applications in a specific stage. This makes it easy to:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>See all jobs you&apos;re <strong>interested in</strong> but haven&apos;t applied to yet</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Track which applications are in the <strong>interview</strong> stage</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Review all <strong>offers received</strong></span>
          </li>
        </ul>
      </section>

      {/* Application Detail */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Application Detail Page</h3>
        <p className="text-sm text-muted-foreground">
          Click on any application to see its full detail page with:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Job information</strong> — Full job details, company, location, and original posting link</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Status controls</strong> — Buttons to change the application status</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Documents</strong> — All resumes and cover letters generated for this job</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Notes</strong> — Add private notes (interview questions, recruiter contacts, follow-up reminders)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Timeline</strong> — Automatic chronological log of all events (status changes, document generation, notes)</span>
          </li>
        </ul>
      </section>

      {/* Notes */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          Adding Notes
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Open the application detail page</li>
          <li>Scroll down to the <strong>Notes</strong> section</li>
          <li>Type your note in the text area</li>
          <li>Click <strong>&quot;Add Note&quot;</strong> to save</li>
        </ol>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Use notes to track: recruiter names and emails, interview dates, salary offers, feedback received, and next steps. This creates a searchable history you can reference later.
          </span>
        </div>
      </section>

      {/* Timeline */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          Activity Timeline
        </h3>
        <p className="text-sm text-muted-foreground">
          The timeline at the bottom of each application detail page automatically records:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Every <strong>status change</strong> with timestamp</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>When <strong>documents</strong> (resumes, cover letters) were generated</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>When <strong>notes</strong> were added</span>
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">
          This gives you a complete audit trail of your interaction with each opportunity.
        </p>
      </section>

      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Pro tip:</strong> The Dashboard page shows a visual summary of your pipeline — how many applications are in each stage. Use it to get a quick overview of your job search progress.
        </span>
      </div>
    </div>
  );
}
