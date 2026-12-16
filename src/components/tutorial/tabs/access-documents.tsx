"use client";

import { FileText, Edit, Download, Trash2, Lightbulb, CheckCircle2, AlertCircle, Eye } from "lucide-react";

export function AccessDocumentsTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="h-6 w-6 text-primary" />
          Access Documents
        </h2>
        <p className="text-muted-foreground mt-1">
          The Documents page is where you find all AI-generated resumes and cover letters. You can view, edit, download as PDF, and manage all your documents from one place.
        </p>
      </div>

      {/* Navigation */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Finding Your Documents</h3>
        <p className="text-sm text-muted-foreground">
          Navigate to <strong>Documents</strong> in the sidebar. You&apos;ll see a list of all your generated documents, including:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Document type</strong> — Resume or Cover Letter</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Job title and company</strong> — Which job this document was created for</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Creation date</strong> — When the document was generated</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Status</strong> — Whether a PDF has been created</span>
          </li>
        </ul>
      </section>

      {/* Viewing */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Eye className="h-5 w-5 text-primary" />
          Viewing a Document
        </h3>
        <p className="text-sm text-muted-foreground">
          Click on any document to open it in the document viewer. You&apos;ll see:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>The full <strong>formatted content</strong> of your resume or cover letter</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Action buttons for <strong>Edit</strong>, <strong>Download PDF</strong>, and <strong>Delete</strong></span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Link back to the <strong>original job listing</strong> this document was created for</span>
          </li>
        </ul>
      </section>

      {/* Editing */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Edit className="h-5 w-5 text-primary" />
          Editing Documents
        </h3>
        <p className="text-sm text-muted-foreground">
          Every document can be edited before downloading. The editor gives you full control:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Click the <strong>&quot;Edit&quot;</strong> button on any document</li>
          <li>The document opens in a <strong>rich text editor</strong> where you can modify the content directly</li>
          <li>Make your changes — fix wording, add details, adjust formatting</li>
          <li>Click <strong>&quot;Save Draft&quot;</strong> to save your changes without generating a PDF</li>
          <li>When you&apos;re satisfied, click <strong>&quot;Create PDF&quot;</strong> to generate the downloadable PDF version</li>
        </ol>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Important:</strong> The AI generates a great starting point, but always review and personalize your documents. Adding your own voice and specific details makes them more authentic and effective.
          </span>
        </div>
      </section>

      {/* Downloading */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Download className="h-5 w-5 text-primary" />
          Downloading as PDF
        </h3>
        <p className="text-sm text-muted-foreground">
          To get a ready-to-submit PDF:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Open the document you want to download</li>
          <li>If you&apos;ve made edits, make sure to click <strong>&quot;Create PDF&quot;</strong> first</li>
          <li>Click the <strong>&quot;Download PDF&quot;</strong> button</li>
          <li>The PDF will be downloaded to your computer, ready to attach to job applications</li>
        </ol>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Always create a new PDF after editing. The &quot;Download PDF&quot; button downloads the last generated PDF — if you&apos;ve made edits since then, click &quot;Create PDF&quot; first to update it.
          </span>
        </div>
      </section>

      {/* Deleting */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Trash2 className="h-5 w-5 text-primary" />
          Deleting Documents
        </h3>
        <p className="text-sm text-muted-foreground">
          To remove a document you no longer need:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Find the document in the Documents list</li>
          <li>Click the <strong>delete</strong> button (trash icon)</li>
          <li>Confirm the deletion</li>
        </ol>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Note:</strong> Deletion is permanent. If you might need a document later, keep it — there&apos;s no storage limit.
          </span>
        </div>
      </section>

      {/* ATS Optimization */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">About ATS Optimization</h3>
        <p className="text-sm text-muted-foreground">
          All resumes generated by JobApply are automatically <strong>ATS-optimized</strong> (Applicant Tracking System). This means:
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Keywords from the job description are naturally incorporated into your resume</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>The format uses clean, parseable structure that ATS software can read correctly</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Your skills and experience are highlighted in ways that match what recruiters&apos; filters look for</span>
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">
          This significantly increases your chances of getting past automated screening — most applications fail at this stage, but JobApply&apos;s AI ensures yours won&apos;t.
        </p>
      </section>

      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Best practice:</strong> Generate a new tailored resume for each job you apply to. A customized resume dramatically increases your chances compared to a generic one.
        </span>
      </div>
    </div>
  );
}
