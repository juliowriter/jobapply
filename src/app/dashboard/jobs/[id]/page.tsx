"use client";

import { formatSalary } from "@/lib/format-salary";
import { SourceCredit } from "@/components/source-credit";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  ExternalLink, Building2, MapPin, DollarSign,
  FileText, Mail, ArrowLeft, Star, EyeOff, Trash2, CheckCircle,
} from "lucide-react";
import Link from "next/link";
import { ProgressSteps } from "@/components/ui/progress-steps";
import { useCreditRates } from "@/hooks/use-credit-rates";

const STATUS_STYLE = {
  met: "text-green-700 dark:text-green-400",
  close: "text-blue-700 dark:text-blue-400",
  missing: "text-amber-700 dark:text-amber-400",
};

const RESUME_STEPS = [
  { label: "Loading profile and job data", duration: 5000 },
  { label: "Generating tailored resume with AI", duration: 25000 },
  { label: "Saving document", duration: 5000 },
];

const COVER_LETTER_STEPS = [
  { label: "Loading profile and job data", duration: 5000 },
  { label: "Writing cover letter with AI", duration: 20000 },
  { label: "Saving document", duration: 5000 },
];

interface Job {
  id: number;
  source: string;
  sourceUrl: string;
  title: string;
  company: string;
  companyLogoUrl: string | null;
  location: string | null;
  workType: string;
  employmentType: string;
  description: string | null;
  descriptionHtml: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  requiredSkills: string[] | null;
  seniorityLevel: string | null;
  matchScore: string | null;
  matchReasoning: string | null;
  requirements: { name: string; core: boolean; evidence: string; status: "met" | "close" | "missing" }[];
  postedAt: string | null;
  discoveredAt: string;
  application: {
    id: number;
    status: string;
    appliedAt: string | null;
  } | null;
  publisher: string | null;
}

export default function JobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { getRateCredits } = useCreditRates();
  const [job, setJob] = useState<Job | null>(null);
  const [generating, setGenerating] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [message, setMessage] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [showDismissForm, setShowDismissForm] = useState(false);
  const [dismissReason, setDismissReason] = useState("");

  const DISMISS_REASONS = [
    "Requires skills I don't have",
    "Wrong field/industry",
    "Too senior",
    "Too junior",
    "Bad location",
    "Low salary",
    "Requires travel",
    "Contract/temp role",
    "Company not interested",
  ];

  useEffect(() => {
    fetchJob();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function fetchJob() {
    const res = await fetch(`/api/jobs/${params.id}`);
    if (res.ok) {
      setJob(await res.json());
    } else {
      setNotFound(true);
    }
  }

  async function createApplication() {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobListingId: job!.id }),
    });
    if (res.ok) {
      fetchJob();
      setMessage("Application created!");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  async function markAsApplied() {
    let appId = job?.application?.id;
    if (!appId) {
      // Create application first
      const createRes = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobListingId: job!.id }),
      });
      if (!createRes.ok) return;
      const data = await createRes.json();
      appId = data.id;
    }
    const res = await fetch(`/api/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "applied" }),
    });
    if (res.ok) {
      fetchJob();
      setMessage("Marked as applied!");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  async function generateDocument(type: "resume" | "cover_letter") {
    // The API creates the application if there isn't one yet
    setGenerating(type);
    setMessage("");

    try {
      const res = await fetch("/api/documents/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobListingId: job!.id,
          docType: type,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          ...(customInstructions.trim() && { customInstructions: customInstructions.trim() }),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessage(`${type === "resume" ? "Resume" : "Cover letter"} generated! Redirecting to editor...`);
        window.dispatchEvent(new Event("credits-updated"));
        router.push(`/dashboard/documents/${data.id}/edit`);
        return;
      } else if (res.status === 402) {
        const data = await res.json();
        setMessage(`Insufficient credits: ${data.error}. `);
      } else {
        const data = await res.json();
        setMessage(`Error: ${data.error}`);
      }
    } catch {
      setMessage("Generation failed. Please check your connection and try again.");
    }
    setGenerating(null);
    fetchJob();
  }

  async function hideJob(reason?: string) {
    const res = await fetch(`/api/jobs/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isHidden: true, dismissReason: reason || null }),
    });
    if (!res.ok) return setMessage("Error: Could not hide this job");
    router.back();
  }

  async function deleteJob() {
    if (!confirm("Delete this job listing and all related applications/documents?")) return;
    const res = await fetch(`/api/jobs/${params.id}`, { method: "DELETE" });
    if (!res.ok) return setMessage("Error: Could not delete this job");
    router.back();
  }

  if (notFound && !job) return <p className="text-muted-foreground">This job could not be found. It may have been deleted.</p>;
  if (!job) return <div className="animate-pulse">Loading...</div>;

  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod);

  return (
    <div className="max-w-4xl space-y-6">
      <Button variant="ghost" onClick={() => router.back()}>
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back
      </Button>

      <div className="space-y-3">
        <h1 className="text-xl md:text-2xl font-bold">{job.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Building2 className="h-4 w-4" />
            {job.company}
          </span>
          {job.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {job.location}
            </span>
          )}
          {salary && (
            <span className="flex items-center gap-1">
              <DollarSign className="h-4 w-4" />
              {salary}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {job.workType && job.workType !== "unknown" && (
            <Badge variant="outline">{job.workType}</Badge>
          )}
          {job.employmentType && job.employmentType !== "unknown" && (
            <Badge variant="outline">{job.employmentType.replace(/_/g, " ")}</Badge>
          )}
          {job.publisher && <Badge variant="outline">{job.publisher}</Badge>}
          {job.seniorityLevel && <Badge>{job.seniorityLevel}</Badge>}
          {job.matchScore && (
            <Badge variant={Number(job.matchScore) >= 70 ? "success" : "secondary"}>
              <Star className="h-3 w-3 mr-1" />
              {Number(job.matchScore).toFixed(0)}% match
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
          {job.sourceUrl && (
          <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4 mr-1" />
              <span className="hidden sm:inline">View Original</span>
              <span className="sm:hidden">Original</span>
            </Button>
          </a>
          )}
          <span className="self-center"><SourceCredit source={job.source} url={job.sourceUrl} /></span>
          <Button variant="ghost" size="sm" onClick={() => setShowDismissForm(!showDismissForm)} title="Hide this job">
            <EyeOff className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={deleteJob} title="Delete this job" className="text-destructive hover:text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
        {showDismissForm && (
          <div className="space-y-2 p-3 rounded-md border bg-muted/50">
            <p className="text-xs text-muted-foreground">Why are you not interested? <span className="opacity-60">(optional — helps improve future searches)</span></p>
            <div className="flex flex-wrap gap-1">
              {DISMISS_REASONS.map((reason) => (
                <button
                  key={reason}
                  onClick={() => hideJob(reason)}
                  className="text-xs px-2 py-1 rounded-full border bg-background hover:bg-accent transition-colors"
                >
                  {reason}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Other reason..."
                value={dismissReason}
                onChange={(e) => setDismissReason(e.target.value)}
                className="text-sm h-8"
                onKeyDown={(e) => {
                  if (e.key === "Enter") hideJob(dismissReason);
                }}
              />
              <Button size="sm" variant="outline" className="h-8" onClick={() => hideJob(dismissReason)}>
                Hide
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => hideJob()}>
                Skip
              </Button>
            </div>
          </div>
        )}
      </div>

      {message && (
        <div className={cn(
          "p-3 rounded-md text-sm",
          message.startsWith("Insufficient") ? "bg-yellow-50 border border-yellow-200 text-yellow-800" : "bg-muted"
        )}>
          {message}
          {message.startsWith("Insufficient") && (
            <Link href="/dashboard/credits" className="ml-1 underline font-medium">
              Buy Credits
            </Link>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <Textarea
            placeholder="Optional: Custom instructions for the AI (e.g., 'Mention my personal AI chatbot project built with LangChain', 'Emphasize my leadership experience')"
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
            rows={2}
            className="text-sm"
          />
          <div className="flex flex-wrap gap-2 md:gap-3">
            {job.application && (
              <Badge className={job.application.status === "applied" ? "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200 border-orange-200 dark:border-orange-800" : "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-green-200 dark:border-green-800"}>
                Status: {job.application.status.replace(/_/g, " ")}
                {job.application.appliedAt && (
                  <span className="ml-1 opacity-80">
                    · {new Date(job.application.appliedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                )}
              </Badge>
            )}
            {(!job.application || ["interested", "resume_generated"].includes(job.application.status)) && (
              <Button variant="outline" size="sm" onClick={markAsApplied}>
                <CheckCircle className="h-4 w-4 mr-1" />
                Mark as Applied
              </Button>
            )}
            <Button
              onClick={() => generateDocument("resume")}
              disabled={!!generating}
            >
              <FileText className="h-4 w-4 mr-1" />
              {generating === "resume" ? "Generating..." : "Generate Resume"}
              {!generating && <span className="ml-1 text-xs opacity-70">({getRateCredits("resume")} cr)</span>}
            </Button>
            <Button
              variant="outline"
              onClick={() => generateDocument("cover_letter")}
              disabled={!!generating}
            >
              <Mail className="h-4 w-4 mr-1" />
              {generating === "cover_letter" ? "Generating..." : "Cover Letter"}
              {!generating && <span className="ml-1 text-xs opacity-70">({getRateCredits("cover_letter")} cr)</span>}
            </Button>
          </div>
          <ProgressSteps
            steps={generating === "cover_letter" ? COVER_LETTER_STEPS : RESUME_STEPS}
            isActive={!!generating}
          />
        </CardContent>
      </Card>

      {/* Match Reasoning */}
      {job.matchReasoning && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Match Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{job.matchReasoning.replace(/^\[AI(-rejected)?\] /, "")}</p>
            {job.requirements.length > 0 && (
              <ul className="mt-4 space-y-2 text-sm">
                {job.requirements.map((r) => (
                  <li key={r.name} className="flex flex-wrap items-baseline gap-x-2">
                    <span className={`w-16 shrink-0 text-xs font-medium ${STATUS_STYLE[r.status]}`}>
                      {r.status === "met" ? "Met" : r.status === "close" ? "Close" : "Missing"}
                    </span>
                    <span className={r.core ? "font-medium" : ""}>{r.name}</span>
                    {r.evidence && <span className="text-xs text-muted-foreground">from your profile: {r.evidence}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Required Skills */}
      {job.requiredSkills && job.requiredSkills.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Required Skills</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {job.requiredSkills.map((skill, i) => (
                <Badge key={i} variant="outline">{skill}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Job Description */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Job Description</CardTitle>
        </CardHeader>
        <CardContent>
          {job.descriptionHtml ? (
            <div
              className="prose prose-sm max-w-none"
              dangerouslySetInnerHTML={{
                __html: job.descriptionHtml.replace(
                  /<a\s+(?![^>]*target=)/gi,
                  '<a target="_blank" rel="noopener noreferrer" '
                ),
              }}
            />
          ) : (
            <p className="text-sm whitespace-pre-wrap">{job.description || "No description available."}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
