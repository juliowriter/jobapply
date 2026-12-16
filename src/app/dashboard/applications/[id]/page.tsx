"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiError, errorMessage } from "@/lib/api-client";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ExternalLink, FileText, Download } from "lucide-react";

interface ApplicationDetail {
  id: number;
  jobListingId: number;
  status: string;
  notes: string | null;
  appliedAt: string | null;
  offeredSalary: number | null;
  offeredSalaryCurrency: string | null;
  createdAt: string;
  updatedAt: string;
  job: {
    title: string;
    company: string;
    location: string | null;
    workType: string;
    sourceUrl: string;
    description: string | null;
    salaryMin: number | null;
    salaryMax: number | null;
  } | null;
  events: {
    id: number;
    eventType: string;
    oldValue: string | null;
    newValue: string | null;
    notes: string | null;
    createdAt: string;
  }[];
  documents: {
    id: number;
    docType: string;
    version: number;
    isActive: boolean;
    pdfPath: string | null;
    createdAt: string;
  }[];
}

const STATUS_OPTIONS = [
  "interested",
  "resume_generated",
  "applied",
  "phone_screen",
  "technical_interview",
  "onsite_interview",
  "offer_received",
  "offer_accepted",
  "offer_declined",
  "rejected",
  "withdrawn",
  "ghosted",
];

const STATUS_COLORS: Record<string, string> = {
  interested: "bg-blue-100 text-blue-800",
  resume_generated: "bg-indigo-100 text-indigo-800",
  applied: "bg-yellow-100 text-yellow-800",
  phone_screen: "bg-purple-100 text-purple-800",
  technical_interview: "bg-purple-200 text-purple-900",
  onsite_interview: "bg-violet-200 text-violet-900",
  offer_received: "bg-green-100 text-green-800",
  offer_accepted: "bg-green-200 text-green-900",
  offer_declined: "bg-orange-100 text-orange-800",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-800",
  ghosted: "bg-gray-200 text-gray-600",
};

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    fetchApp();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function fetchApp() {
    try {
      const data = await apiFetch<ApplicationDetail>(`/api/applications/${id}`);
      setApp(data);
      setNotes(data.notes || "");
      setLoadError("");
    } catch (err) {
      setLoadError(err instanceof ApiError && err.status === 404
        ? "This application doesn't exist or was deleted."
        : errorMessage(err, "Couldn't load this application."));
    }
  }

  async function patchApp(update: Record<string, unknown>) {
    setSaving(true);
    setActionError("");
    try {
      await apiFetch(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify(update) });
      await fetchApp();
    } catch (err) {
      setActionError(errorMessage(err, "Couldn't save your changes."));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(status: string) {
    await patchApp({ status });
  }

  async function saveNotes() {
    await patchApp({ notes });
  }

  if (loadError && !app) {
    return (
      <div className="p-8 space-y-3">
        <p className="text-muted-foreground">{loadError}</p>
        <Button variant="outline" onClick={() => router.push("/dashboard/applications")}>Back to applications</Button>
      </div>
    );
  }

  if (!app) {
    return <div className="p-8 text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="max-w-4xl space-y-6">
      {actionError && (
        <div className="p-3 rounded-md text-sm bg-red-50 border border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200">
          {actionError}
        </div>
      )}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard/applications")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
      </div>

      {/* Header */}
      <div>
        <h1 className="text-xl md:text-2xl font-bold">{app.job?.title || "Unknown Position"}</h1>
        <p className="text-base md:text-lg text-muted-foreground">{app.job?.company || "Unknown Company"}</p>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[app.status] || "bg-gray-100 text-gray-800"}`}>
            {app.status.replace(/_/g, " ")}
          </span>
          {app.job?.location && <span className="text-sm text-muted-foreground">{app.job.location}</span>}
          {app.job?.workType && app.job.workType !== "unknown" && <Badge variant="secondary">{app.job.workType}</Badge>}
          {app.job?.sourceUrl && (
            <a href={app.job.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1">
              Listing <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status Management */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Update Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    onClick={() => updateStatus(status)}
                    disabled={saving || app.status === status}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      app.status === status
                        ? STATUS_COLORS[status] + " ring-2 ring-offset-1 ring-primary"
                        : "bg-muted hover:bg-muted/80 text-muted-foreground"
                    }`}
                  >
                    {status.replace(/_/g, " ")}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes about this application..."
              />
              <Button className="mt-2" size="sm" onClick={saveNotes} disabled={saving}>
                {saving ? "Saving..." : "Save Notes"}
              </Button>
            </CardContent>
          </Card>

          {/* Salary Info */}
          {(app.job?.salaryMin || app.job?.salaryMax || app.offeredSalary) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Compensation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(app.job?.salaryMin || app.job?.salaryMax) && (
                  <p className="text-sm">
                    <span className="font-medium">Listed Range:</span>{" "}
                    {app.job.salaryMin && `$${app.job.salaryMin.toLocaleString()}`}
                    {app.job.salaryMin && app.job.salaryMax && " - "}
                    {app.job.salaryMax && `$${app.job.salaryMax.toLocaleString()}`}
                  </p>
                )}
                {app.offeredSalary && (
                  <p className="text-sm">
                    <span className="font-medium">Offered:</span>{" "}
                    ${app.offeredSalary.toLocaleString()} {app.offeredSalaryCurrency || "USD"}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Documents */}
          {app.documents.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Generated Documents</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {app.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {doc.docType === "resume" ? "Resume" : doc.docType === "cover_letter" ? "Cover Letter" : doc.docType}
                        </span>
                        <span className="text-xs text-muted-foreground">v{doc.version}</span>
                        {doc.isActive && <Badge variant="success">Active</Badge>}
                      </div>
                      {doc.pdfPath && (
                        <a href={doc.pdfPath} target="_blank" rel="noopener noreferrer">
                          <Button variant="ghost" size="sm">
                            <Download className="h-4 w-4 mr-1" /> PDF
                          </Button>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar - Timeline */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Created event */}
                <TimelineItem
                  date={app.createdAt}
                  label="Application created"
                  type="created"
                />

                {/* Status change events */}
                {app.events.map((event) => (
                  <TimelineItem
                    key={event.id}
                    date={event.createdAt}
                    label={
                      event.eventType === "status_change"
                        ? `${(event.oldValue || "").replace(/_/g, " ")} → ${(event.newValue || "").replace(/_/g, " ")}`
                        : event.eventType
                    }
                    type={event.eventType}
                    notes={event.notes}
                  />
                ))}

                {/* Applied date */}
                {app.appliedAt && (
                  <TimelineItem
                    date={app.appliedAt}
                    label="Applied"
                    type="applied"
                  />
                )}
              </div>

              {app.events.length === 0 && (
                <p className="text-sm text-muted-foreground">No events yet. Update the status to see timeline.</p>
              )}
            </CardContent>
          </Card>

          {/* Key Dates */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Key Dates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="font-medium">Tracked since:</span>{" "}
                {new Date(app.createdAt).toLocaleDateString()}
              </p>
              {app.appliedAt && (
                <p>
                  <span className="font-medium">Applied:</span>{" "}
                  {new Date(app.appliedAt).toLocaleDateString()}
                </p>
              )}
              <p>
                <span className="font-medium">Last updated:</span>{" "}
                {new Date(app.updatedAt).toLocaleDateString()}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function TimelineItem({ date, label, type, notes }: { date: string; label: string; type: string; notes?: string | null }) {
  const dotColor =
    type === "created" ? "bg-blue-500" :
    type === "applied" ? "bg-yellow-500" :
    type === "status_change" ? "bg-primary" :
    "bg-gray-400";

  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className={`w-2.5 h-2.5 rounded-full ${dotColor} mt-1.5`} />
        <div className="w-px flex-1 bg-border" />
      </div>
      <div className="pb-4">
        <p className="text-sm font-medium">{label}</p>
        {notes && <p className="text-xs text-muted-foreground mt-0.5">{notes}</p>}
        <p className="text-xs text-muted-foreground">
          {new Date(date).toLocaleString()}
        </p>
      </div>
    </div>
  );
}
