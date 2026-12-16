"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ExternalLink, Building2 } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/api-client";

interface Application {
  id: number;
  status: string;
  appliedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  jobTitle: string;
  company: string;
  location: string | null;
  workType: string;
  sourceUrl: string;
  jobListingId: number;
}

const STATUSES = [
  "interested", "resume_generated", "applied", "phone_screen",
  "technical_interview", "onsite_interview", "offer_received",
  "offer_accepted", "offer_declined", "rejected", "withdrawn", "ghosted",
];

export default function ApplicationsPage() {
  const [apps, setApps] = useState<Application[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchApps();
  }, []);

  async function fetchApps() {
    try {
      const data = await apiFetch<Application[]>("/api/applications");
      setApps(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Couldn't load your applications."));
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(appId: number, status: string) {
    try {
      await apiFetch(`/api/applications/${appId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    } catch (err) {
      setError(errorMessage(err, "Couldn't update the status."));
    }
    fetchApps();
  }

  const filtered = filter ? apps.filter((a) => a.status === filter) : apps;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Applications</h1>

      {error && (
        <div className="p-3 rounded-md text-sm bg-red-50 border border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-muted-foreground animate-pulse">Loading applications...</p>}

      <div className="flex gap-2 flex-wrap">
        <Button
          variant={filter === "" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("")}
        >
          All ({apps.length})
        </Button>
        {STATUSES.map((status) => {
          const count = apps.filter((a) => a.status === status).length;
          if (count === 0) return null;
          return (
            <Button
              key={status}
              variant={filter === status ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(status)}
            >
              {status.replace(/_/g, " ")} ({count})
            </Button>
          );
        })}
      </div>

      {loading ? null : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            No applications yet. Browse job listings and mark positions as interested.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => (
            <Card key={app.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/applications/${app.id}`}
                      className="font-semibold hover:text-primary line-clamp-1"
                    >
                      {app.jobTitle}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs md:text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3 md:h-3.5 md:w-3.5" />
                        {app.company}
                      </span>
                      {app.location && <span>{app.location}</span>}
                      <span>{new Date(app.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      className="text-xs border rounded px-2 py-1 max-w-[140px]"
                      value={app.status}
                      onChange={(e) => updateStatus(app.id, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                    <a
                      href={app.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-primary"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
