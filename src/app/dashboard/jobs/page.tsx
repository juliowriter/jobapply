"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import Link from "next/link";
import { formatSalary } from "@/lib/format-salary";
import { SourceCredit } from "@/components/source-credit";
import { MissingSkills } from "@/components/missing-skills";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  ExternalLink, Eye, EyeOff, Building2, MapPin, Clock,
  DollarSign, ChevronLeft, ChevronRight, Play, Loader2,
  ChevronDown, Plus, Link as LinkIcon, FileText, X, Star, Upload, CheckCircle, AlertTriangle, Filter, ListChecks,
} from "lucide-react";
import { ProgressSteps } from "@/components/ui/progress-steps";
import { useCreditRates } from "@/hooks/use-credit-rates";

const SEARCH_STEPS = [
  { label: "Searching for jobs...", duration: 20000 },
  { label: "Scoring jobs by relevance...", duration: 15000 },
  { label: "Evaluating with AI judge...", duration: 40000 },
  { label: "Finalizing results...", duration: 10000 },
];

interface Job {
  id: number;
  source: string;
  salaryPeriod?: string | null;
  salaryCurrency?: string | null;
  sourceUrl: string;
  title: string;
  company: string;
  location: string | null;
  workType: string;
  employmentType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  matchScore: string | null;
  matchReasoning: string | null;
  requirements: { name: string; status: string }[];
  postedAt: string | null;
  discoveredAt: string;
  isHidden: boolean;
  applicationStatus: string | null;
  applicationAppliedAt: string | null;
  publisher: string | null;
}

interface SearchConfig {
  id: number;
  name: string;
  isActive: boolean;
}

export default function JobsPage() {
  return (
    <Suspense fallback={<div className="animate-pulse">Loading...</div>}>
      <JobsPageContent />
    </Suspense>
  );
}

function JobsPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { getRateCredits } = useCreditRates();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [workType, setWorkType] = useState(searchParams.get("workType") || "");
  const [sourceFilter, setSourceFilter] = useState(searchParams.get("source") || "");
  const [hasApplication, setHasApplication] = useState(searchParams.get("interested") === "true");
  const [appliedOnly, setAppliedOnly] = useState(searchParams.get("applied") === "true");
  const [hideApplied, setHideApplied] = useState(searchParams.get("hideApplied") === "true");
  const [showHidden, setShowHidden] = useState(searchParams.get("hidden") === "true");
  const [loading, setLoading] = useState(true);
  const [searchNotice, setSearchNotice] = useState("");
  const [loadError, setLoadError] = useState(false);
  const isInitialized = useRef(false);
  const latestRequest = useRef(0);
  const fetchJobsRef = useRef<(searchOverride?: string, pageOverride?: number) => void>(() => {});

  // Search runner state
  const [configs, setConfigs] = useState<SearchConfig[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchRunning, setSearchRunning] = useState(false);
  const [searchResult, setSearchResult] = useState<string | null>(null);
  const [searchProgress, setSearchProgress] = useState<string>("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Add job state
  const [showAddJob, setShowAddJob] = useState(false);
  const [addMode, setAddMode] = useState<"url" | "manual" | "file">("url");
  const [addUrl, setAddUrl] = useState("");
  const [addTitle, setAddTitle] = useState("");
  const [addCompany, setAddCompany] = useState("");
  const [addDescription, setAddDescription] = useState("");
  const [addLocation, setAddLocation] = useState("");
  const [addFile, setAddFile] = useState<File | null>(null);
  const [addJobSubmitting, setAddJobSubmitting] = useState(false);
  const [addJobMessage, setAddJobMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dismiss with reason state
  const [dismissingJobId, setDismissingJobId] = useState<number | null>(null);
  const [dismissReason, setDismissReason] = useState("");

  // Dismiss reasons management
  const [showDismissReasons, setShowDismissReasons] = useState(false);
  const [showMissingSkills, setShowMissingSkills] = useState(false);
  const [dismissReasons, setDismissReasons] = useState<string[]>([]);
  const [dismissReasonsLoading, setDismissReasonsLoading] = useState(false);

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

  // Build URL from current filter state
  function getFilterUrl(pageOverride?: number) {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (workType) params.set("workType", workType);
    if (sourceFilter) params.set("source", sourceFilter);
    if (hasApplication) params.set("interested", "true");
    if (appliedOnly) params.set("applied", "true");
    if (hideApplied) params.set("hideApplied", "true");
    if (showHidden) params.set("hidden", "true");
    const pg = pageOverride ?? page;
    if (pg > 1) params.set("page", String(pg));
    const str = params.toString();
    return str ? `${pathname}?${str}` : pathname;
  }

  // Active filter labels for the alert banner
  const activeFilterLabels: string[] = [];
  if (search) activeFilterLabels.push(`"${search}"`);
  if (workType) activeFilterLabels.push(workType.charAt(0).toUpperCase() + workType.slice(1));
  if (sourceFilter) activeFilterLabels.push(sourceFilter === "manual" ? "Manual" : sourceFilter);
  if (hasApplication) activeFilterLabels.push("Interested");
  if (appliedOnly) activeFilterLabels.push("Applied");
  if (hideApplied) activeFilterLabels.push("Hide Applied");
  if (showHidden) activeFilterLabels.push("Hidden");
  const hasActiveFilters = activeFilterLabels.length > 0;

  function clearAllFilters() {
    setSearch("");
    setWorkType("");
    setSourceFilter("");
    setHasApplication(false);
    setAppliedOnly(false);
    setHideApplied(false);
    setShowHidden(false);
    setPage(1);
    router.replace(pathname, { scroll: false });
    // A text-only search changes no effect dependency, so nothing else would refetch
    if (search && page === 1 && activeFilterLabels.length === 1) fetchJobs("", 1);
  }

  useEffect(() => {
    fetchJobs();
    fetchConfigs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, workType, sourceFilter, hasApplication, appliedOnly, hideApplied, showHidden]);

  // Sync filter state to URL for persistence across navigation
  useEffect(() => {
    if (!isInitialized.current) {
      isInitialized.current = true;
      return;
    }
    router.replace(getFilterUrl(), { scroll: false });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, workType, sourceFilter, hasApplication, appliedOnly, hideApplied, showHidden]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function fetchConfigs() {
    try {
      const res = await fetch("/api/search-configs");
      if (res.ok) {
        const data = await res.json();
        setConfigs(data.filter((c: SearchConfig) => c.isActive));
      }
    } catch {}
  }

  async function fetchJobs(searchOverride?: string, pageOverride?: number) {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(pageOverride ?? page),
      limit: "30",
      search: searchOverride ?? search,
      sortBy: "discovered_at",
      sortOrder: "desc",
    });
    if (workType) params.set("workType", workType);
    if (sourceFilter) params.set("source", sourceFilter);
    if (hasApplication) params.set("hasApplication", "true");
    if (appliedOnly) params.set("appliedOnly", "true");
    if (hideApplied) params.set("hideApplied", "true");
    if (showHidden) params.set("showHidden", "true");

    // Only the latest request may update the list (filters can change meanwhile)
    const requestId = ++latestRequest.current;
    try {
      const res = await fetch(`/api/jobs?${params}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (requestId !== latestRequest.current) return;
      setJobs(data.jobs || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setLoadError(false);
    } catch {
      if (requestId === latestRequest.current) setLoadError(true);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }
  // Polling outlives the render that started it, so it calls the current version
  useEffect(() => {
    fetchJobsRef.current = fetchJobs;
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (page === 1) fetchJobs(undefined, 1);
    else setPage(1); // the page effect fetches
    router.replace(getFilterUrl(1), { scroll: false });
  }

  // Start polling for search status
  function startPolling(configIds: number[], startErrors: string[] = []) {
    if (pollingRef.current) clearInterval(pollingRef.current);

    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/jobs/search/status?all=true");
        if (!res.ok) return;
        const statuses = await res.json();

        // Check if any of our configs are still running
        const tracked = statuses.filter((s: { configId: number }) => configIds.includes(s.configId));
        const running = tracked.filter((s: { status: string }) => s.status === "running");
        // "idle" = acknowledged in another tab; a missing config was deleted. Neither will ever complete.
        const completed = tracked.filter((s: { status: string }) => s.status === "completed" || s.status === "failed");

        // Update progress text with source-level detail
        if (running.length > 0) {
          const progressParts: string[] = [];
          for (const r of running) {
            progressParts.push(`${r.name}: searching...`);
          }
          setSearchProgress(progressParts.join(" | "));
        }

        // All done?
        if (running.length === 0) {
          if (pollingRef.current) clearInterval(pollingRef.current);
          pollingRef.current = null;
          setSearchRunning(false);
          setSearchProgress("");

          // Aggregate results
          let totalNew = 0, totalAiApproved = 0, totalPending = 0;
          const errors = [...startErrors];
          const notices = new Set<string>();

          for (const c of completed) {
            if (c.status === "completed" && c.result) {
              totalNew += c.result.totalNew || 0;
              if (c.result.notice) notices.add(c.result.notice);
              totalAiApproved += c.result.aiApproved || 0;
              totalPending += c.result.aiPending || 0;
            } else if (c.status === "failed") {
              errors.push(`${c.name}: ${c.result?.error || "Search failed"}`);
            }
          }

          const failedNote = errors.length > 0 ? ` (${errors.join("; ")})` : "";
          if (totalAiApproved > 0) {
            setSearchResult(`Search complete: ${totalAiApproved} new job${totalAiApproved !== 1 ? "s" : ""} added to your list${failedNote}`);
          } else if (errors.length > 0) {
            setSearchResult(`Error: ${errors.join("; ")}`);
          } else if (completed.length === 0) {
            setSearchResult(null);
          } else if (totalPending > 0) {
            setSearchResult(`Error: ${totalPending} new job${totalPending !== 1 ? "s" : ""} could not be reviewed by the AI yet. They will be checked for free on your next search.`);
          } else if (totalNew === 0) {
            setSearchResult("noResults");
          } else {
            setSearchResult(`noMatches:${totalNew}`);
          }

          setSearchNotice(Array.from(notices).join(" "));
          setPage(1);
          fetchJobsRef.current(undefined, 1);
          window.dispatchEvent(new Event("credits-updated"));

          // Clear search status on the configs
          for (const c of completed) {
            fetch("/api/jobs/search", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ searchConfigId: c.configId }),
            }).catch(() => {});
          }
        }
      } catch {
        // Polling error — keep trying
      }
    }, 5000);
  }

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  async function runSearchConfig(configId: number) {
    setShowDropdown(false);
    setSearchRunning(true);
    setSearchNotice("");
    setSearchResult(null);
    setSearchProgress("Starting search...");
    try {
      const res = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ searchConfigId: configId }),
      });
      const data = await res.json();
      if (res.ok || res.status === 409) {
        // Search started (or already running) — start polling
        startPolling([configId]);
      } else {
        setSearchResult(`Error: ${data.error}`);
        setSearchRunning(false);
        setSearchProgress("");
      }
    } catch {
      setSearchResult("Error: Search failed to start");
      setSearchRunning(false);
      setSearchProgress("");
    }
  }

  async function runAllSearches() {
    setShowDropdown(false);
    setSearchRunning(true);
    setSearchResult(null);
    setSearchProgress("Starting searches...");

    const configIds: number[] = [];
    const errors: string[] = [];
    for (const config of configs) {
      try {
        const res = await fetch("/api/jobs/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ searchConfigId: config.id }),
        });
        if (res.ok || res.status === 409) {
          configIds.push(config.id);
        } else {
          const data = await res.json().catch(() => ({}));
          errors.push(`${config.name}: ${data.error || "Failed to start"}`);
        }
      } catch {
        errors.push(`${config.name}: Failed to start`);
      }
    }

    if (configIds.length > 0) {
      startPolling(configIds, errors);
    } else {
      setSearchResult(`Error: ${errors.join("; ") || "Failed to start any searches"}`);
      setSearchRunning(false);
      setSearchProgress("");
    }
  }

  async function toggleHidden(jobId: number, hidden: boolean) {
    await fetch(`/api/jobs/${jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isHidden: hidden }),
    });
    fetchJobs();
  }

  async function dismissJob(jobId: number, reason: string) {
    await fetch(`/api/jobs/${jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isHidden: true, dismissReason: reason || null }),
    });
    setDismissingJobId(null);
    setDismissReason("");
    fetchJobs();
  }

  async function fetchDismissReasons() {
    setDismissReasonsLoading(true);
    try {
      const res = await fetch("/api/jobs/dismiss-reasons");
      if (res.ok) {
        const data = await res.json();
        setDismissReasons(data.reasons || []);
      }
    } catch { /* ignore */ }
    setDismissReasonsLoading(false);
  }

  async function deleteDismissReason(reason?: string) {
    await fetch("/api/jobs/dismiss-reasons", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reason ? { reason } : {}),
    });
    fetchDismissReasons();
  }

  async function handleAddJob(e: React.FormEvent) {
    e.preventDefault();
    setAddJobSubmitting(true);
    setAddJobMessage(null);

    try {
      let res: Response;

      if (addMode === "file") {
        if (!addFile) return;
        const formData = new FormData();
        formData.append("file", addFile);
        res = await fetch("/api/jobs", { method: "POST", body: formData });
      } else {
        const body: Record<string, unknown> = {};
        if (addMode === "url") {
          body.url = addUrl;
        } else {
          body.title = addTitle;
          body.description = addDescription;
          if (addUrl) body.url = addUrl;
          if (addCompany) body.company = addCompany;
          if (addLocation) body.location = addLocation;
        }
        res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }

      const data = await res.json();

      if (res.ok) {
        const isDup = data.duplicate;
        setAddJobMessage({
          type: "success",
          text: isDup
            ? `Job already exists: "${data.job.title}" at ${data.job.company}`
            : `Added: "${data.job.title}" at ${data.job.company}`,
        });
        setAddUrl("");
        setAddTitle("");
        setAddCompany("");
        setAddDescription("");
        setAddLocation("");
        setAddFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        setPage(1);
        fetchJobs();
        if (addMode !== "manual") window.dispatchEvent(new Event("credits-updated"));
      } else if (res.status === 402) {
        setAddJobMessage({ type: "error", text: data.error || "Insufficient credits" });
      } else {
        setAddJobMessage({ type: "error", text: data.error || "Failed to add job" });
        if (addMode === "url") {
          setAddMode("manual");
          setAddJobMessage({
            type: "error",
            text: `${data.error || "Failed to add job"} — switched to manual entry.`,
          });
        }
      }
    } catch {
      setAddJobMessage({ type: "error", text: "Network error" });
    }
    setAddJobSubmitting(false);
  }

  function timeAgo(dateStr: string): string {
    const d = new Date(dateStr);
    const now = new Date();
    const hours = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60));
    if (hours < 1) return "just now";
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "1 day ago";
    return `${days} days ago`;
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl md:text-3xl font-bold">Job Listings</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{total} jobs</span>

          {/* Add Job button */}
          <Button
            onClick={() => { setShowAddJob(!showAddJob); setAddJobMessage(null); }}
            variant="outline"
            size="sm"
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Job</span>
          </Button>

          {/* Run Search dropdown */}
          <div className="relative" ref={dropdownRef}>
            <Button
              onClick={() => setShowDropdown(!showDropdown)}
              disabled={searchRunning || configs.length === 0}
              size="sm"
              className="gap-1.5"
            >
              {searchRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">{searchRunning ? "Searching..." : "Run Search"}</span>
              <span className="sm:hidden">{searchRunning ? "..." : "Search"}</span>
              <ChevronDown className="h-3 w-3" />
            </Button>

            {showDropdown && (
              <div className="absolute right-0 mt-1 w-56 sm:w-64 rounded-md border bg-popover shadow-lg z-50">
                <div className="p-1">
                  <button
                    onClick={runAllSearches}
                    className="w-full text-left px-3 py-2 text-sm font-medium rounded hover:bg-accent transition-colors"
                  >
                    Run All Searches ({configs.length})
                  </button>
                  <div className="h-px bg-border my-1" />
                  {configs.map((config) => (
                    <button
                      key={config.id}
                      onClick={() => runSearchConfig(config.id)}
                      className="w-full text-left px-3 py-2 text-sm rounded hover:bg-accent transition-colors"
                    >
                      {config.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search progress bar */}
      <ProgressSteps steps={SEARCH_STEPS} isActive={searchRunning} />

      {/* Add Job form */}
      {showAddJob && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Add Job Listing</h3>
              <button onClick={() => setShowAddJob(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode tabs */}
            <div className="flex gap-1">
              <Button
                type="button"
                variant={addMode === "url" ? "default" : "outline"}
                size="sm"
                onClick={() => setAddMode("url")}
                className="gap-1.5"
              >
                <LinkIcon className="h-3.5 w-3.5" />
                From URL
              </Button>
              <Button
                type="button"
                variant={addMode === "manual" ? "default" : "outline"}
                size="sm"
                onClick={() => setAddMode("manual")}
                className="gap-1.5"
              >
                <FileText className="h-3.5 w-3.5" />
                Manual Entry
              </Button>
              <Button
                type="button"
                variant={addMode === "file" ? "default" : "outline"}
                size="sm"
                onClick={() => setAddMode("file")}
                className="gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload File
              </Button>
            </div>

            <form onSubmit={handleAddJob} className="space-y-3">
              {addMode === "file" ? (
                <div className="flex gap-2 items-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt"
                    onChange={(e) => setAddFile(e.target.files?.[0] || null)}
                    className="flex-1 text-sm file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                  />
                  <Button type="submit" size="sm" disabled={addJobSubmitting || !addFile}>
                    {addJobSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Import"}
                    {!addJobSubmitting && <span className="ml-1 text-xs opacity-70">({getRateCredits("url_import")} cr)</span>}
                  </Button>
                </div>
              ) : addMode === "url" ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="Paste job listing URL..."
                    value={addUrl}
                    onChange={(e) => setAddUrl(e.target.value)}
                    required
                    type="url"
                    className="flex-1"
                  />
                  <Button type="submit" size="sm" disabled={addJobSubmitting || !addUrl}>
                    {addJobSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
                    {!addJobSubmitting && <span className="ml-1 text-xs opacity-70">({getRateCredits("url_import")} cr)</span>}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      placeholder="Job title *"
                      value={addTitle}
                      onChange={(e) => setAddTitle(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Company"
                      value={addCompany}
                      onChange={(e) => setAddCompany(e.target.value)}
                    />
                  </div>
                  <Textarea
                    placeholder="Job description *"
                    value={addDescription}
                    onChange={(e) => setAddDescription(e.target.value)}
                    required
                    rows={4}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      placeholder="Location (optional)"
                      value={addLocation}
                      onChange={(e) => setAddLocation(e.target.value)}
                    />
                    <Input
                      placeholder="Job listing URL (optional)"
                      value={addUrl}
                      onChange={(e) => setAddUrl(e.target.value)}
                      type="url"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={addJobSubmitting || !addTitle || !addDescription}>
                    {addJobSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Add Job
                  </Button>
                </div>
              )}
            </form>

            {addJobMessage && (
              <div className={`text-sm p-2 rounded ${addJobMessage.type === "success" ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"}`}>
                {addJobMessage.text}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {loadError && (
        <div className="p-3 rounded-md text-sm bg-red-50 border border-red-200 text-red-800">
          Could not load your jobs. Please refresh the page.
        </div>
      )}

      {searchNotice && !searchRunning && (
        <div className="p-3 rounded-md text-sm bg-yellow-50 border border-yellow-200 text-yellow-800 dark:bg-yellow-950 dark:border-yellow-800 dark:text-yellow-200">
          {searchNotice}
        </div>
      )}

      {/* Search progress banner */}
      {searchRunning && searchProgress && (
        <div className="flex items-center gap-2 p-3 rounded-md text-sm bg-blue-50 border border-blue-200 text-blue-800">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>{searchProgress}</span>
        </div>
      )}

      {/* Search result banner */}
      {searchResult && (
        <div className={`flex items-center justify-between p-3 rounded-md text-sm ${
          searchResult.startsWith("noResults") || searchResult.startsWith("noMatches") ? "bg-amber-50 border border-amber-200 text-amber-800"
          : searchResult.startsWith("Error") ? "bg-red-50 border border-red-200 text-red-800"
          : "bg-green-50 border border-green-200 text-green-800"
        }`}>
          {searchResult.startsWith("noResults") ? (
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <span className="font-medium">Search complete: no new jobs found.</span>
                <span className="block mt-1">
                  Try widening your search by adding more job titles or adjusting filters.{" "}
                  <Link href="/dashboard/search-configs" className="underline font-medium">Edit Search Configs</Link>
                </span>
              </div>
            </div>
          ) : searchResult.startsWith("noMatches") ? (
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <span className="font-medium">Search complete: {searchResult.split(":")[1]} jobs found, but none matched your profile well enough.</span>
                <span className="block mt-1">
                  Try adjusting your search config, reviewing your{" "}
                  <button onClick={() => { setShowDismissReasons(true); fetchDismissReasons(); }} className="underline font-medium">AI Filters</button>
                  , or editing your{" "}
                  <Link href="/dashboard/search-configs" className="underline font-medium">Search Configs</Link>.
                </span>
              </div>
            </div>
          ) : (
            <span>{searchResult}</span>
          )}
          <button
            onClick={() => setSearchResult(null)}
            className="text-muted-foreground hover:text-foreground ml-2 shrink-0"
          >
            x
          </button>
        </div>
      )}

      {/* Search + filters */}
      <div className="space-y-3">
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            placeholder="Search jobs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" variant="outline" size="sm">Search</Button>
        </form>
        <div className="flex gap-1 flex-wrap">
          {["", "remote", "hybrid", "onsite"].map((wt) => (
            <Button
              key={wt}
              type="button"
              variant={workType === wt ? "default" : "outline"}
              size="sm"
              onClick={() => { setWorkType(wt); setPage(1); }}
            >
              {wt || "All"}
            </Button>
          ))}
          <span className="w-px bg-border mx-1" />
          <Button
            type="button"
            variant={hasApplication ? "default" : "outline"}
            size="sm"
            onClick={() => { setHasApplication(!hasApplication); if (!hasApplication) setAppliedOnly(false); setPage(1); }}
            className="gap-1"
          >
            <Star className="h-3 w-3" />
            Interested
          </Button>
          <Button
            type="button"
            variant={appliedOnly ? "default" : "outline"}
            size="sm"
            onClick={() => { setAppliedOnly(!appliedOnly); if (!appliedOnly) { setHasApplication(false); setHideApplied(false); } setPage(1); }}
            className="gap-1"
          >
            <CheckCircle className="h-3 w-3" />
            Applied
          </Button>
          <Button
            type="button"
            variant={hideApplied ? "default" : "outline"}
            size="sm"
            onClick={() => { setHideApplied(!hideApplied); if (!hideApplied) setAppliedOnly(false); setPage(1); }}
            className="gap-1"
          >
            <EyeOff className="h-3 w-3" />
            Hide Applied
          </Button>
          <Button
            type="button"
            variant={sourceFilter === "manual" ? "default" : "outline"}
            size="sm"
            onClick={() => { setSourceFilter(sourceFilter === "manual" ? "" : "manual"); setPage(1); }}
          >
            Manual
          </Button>
          <Button
            type="button"
            variant={showHidden ? "default" : "outline"}
            size="sm"
            onClick={() => { setShowHidden(!showHidden); setPage(1); }}
            className="gap-1"
          >
            <EyeOff className="h-3 w-3" />
            Hidden
          </Button>
          <span className="w-px bg-border mx-1" />
          <Button
            type="button"
            variant={showDismissReasons ? "default" : "outline"}
            size="sm"
            onClick={() => { setShowDismissReasons(!showDismissReasons); if (!showDismissReasons) fetchDismissReasons(); }}
            className="gap-1"
          >
            <AlertTriangle className="h-3 w-3" />
            AI Filters
          </Button>
          <Button
            type="button"
            variant={showMissingSkills ? "default" : "outline"}
            size="sm"
            onClick={() => setShowMissingSkills(!showMissingSkills)}
            className="gap-1"
          >
            <ListChecks className="h-3 w-3" />
            Missing Skills
          </Button>
        </div>
      </div>

      {showMissingSkills && <MissingSkills onRechecked={() => fetchJobsRef.current()} />}

      {showDismissReasons && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-semibold text-sm">Dismiss Reasons (AI Filters)</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  These are learned from jobs you dismissed. They influence which new jobs the AI shows you.
                </p>
              </div>
              {dismissReasons.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => deleteDismissReason()}
                  className="text-red-600 hover:text-red-700 text-xs"
                >
                  Clear All
                </Button>
              )}
            </div>
            {dismissReasonsLoading ? (
              <div className="text-sm text-muted-foreground">Loading...</div>
            ) : dismissReasons.length === 0 ? (
              <div className="text-sm text-muted-foreground">No dismiss reasons set. When you hide jobs with a reason, they appear here.</div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {dismissReasons.map((reason) => (
                  <span key={reason} className="inline-flex items-center gap-1 bg-orange-50 border border-orange-200 text-orange-800 text-xs px-2.5 py-1.5 rounded-full">
                    {reason}
                    <button
                      onClick={() => deleteDismissReason(reason)}
                      className="ml-0.5 hover:text-red-600"
                      title="Remove this reason"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Active filters alert */}
      {hasActiveFilters && (
        <div className="flex items-center justify-between p-2.5 rounded-md text-sm bg-blue-50 border border-blue-200 text-blue-800">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 shrink-0" />
            <span>Filters active: {activeFilterLabels.join(", ")}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={clearAllFilters} className="text-blue-800 hover:text-blue-900 h-7 text-xs">
            Clear all
          </Button>
        </div>
      )}

      {loading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="p-8 md:p-12 text-center text-muted-foreground">
            No jobs found. Create a search configuration and run a search to find jobs.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Card key={job.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-3 md:p-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/dashboard/jobs/${job.id}`}
                      className="text-sm md:text-base font-semibold hover:text-primary transition-colors line-clamp-2"
                    >
                      {job.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs md:text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3 md:h-3.5 md:w-3.5" />
                        {job.company}
                      </span>
                      {job.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3 md:h-3.5 md:w-3.5" />
                          <span className="truncate max-w-[120px] sm:max-w-none">{job.location}</span>
                        </span>
                      )}
                      {(job.salaryMin || job.salaryMax) && (
                        <span className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3 md:h-3.5 md:w-3.5" />
                          {formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod)}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 md:h-3.5 md:w-3.5" />
                        {timeAgo(job.discoveredAt)}
                      </span>
                    </div>
                    {job.matchReasoning && job.matchReasoning.startsWith("[AI]") && (
                      <p className="text-xs text-muted-foreground mt-1 italic line-clamp-1">
                        {job.matchReasoning.replace("[AI] ", "")}
                      </p>
                    )}
                    {job.requirements.some((r) => r.status === "missing") && (
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                        Missing: {job.requirements.filter((r) => r.status === "missing").map((r) => r.name).join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                    {job.applicationStatus && (
                      <Badge className={`text-xs ${job.applicationStatus === "applied" ? "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200 border-orange-200 dark:border-orange-800" : "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-green-200 dark:border-green-800"}`}>
                        {job.applicationStatus.replace(/_/g, " ")}
                        {job.applicationAppliedAt && (
                          <span className="ml-1 opacity-70">
                            · {new Date(job.applicationAppliedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </Badge>
                    )}
                    {job.matchScore && (
                      <Badge variant={Number(job.matchScore) >= 70 ? "success" : "secondary"} className="text-xs">
                        {Number(job.matchScore).toFixed(0)}%
                      </Badge>
                    )}
                    {job.workType && job.workType !== "unknown" && (
                      <Badge variant="outline" className="text-xs">{job.workType}</Badge>
                    )}
                    {job.source === "manual" ? (
                      <Badge className="text-xs bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800">
                        manual
                      </Badge>
                    ) : job.publisher ? (
                      <Badge variant="outline" className="text-xs hidden sm:inline-flex">{job.publisher}</Badge>
                    ) : null}
                    <SourceCredit source={job.source} url={job.sourceUrl} />
                    {job.sourceUrl && (
                      <a
                        href={job.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {job.isHidden ? (
                      <button
                        onClick={() => toggleHidden(job.id, false)}
                        className="text-muted-foreground hover:text-primary"
                        title="Show"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    ) : dismissingJobId === job.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => dismissJob(job.id, "")}
                          className="text-xs text-muted-foreground hover:text-foreground px-1"
                          title="Hide without reason"
                        >
                          Skip
                        </button>
                        <button
                          onClick={() => { setDismissingJobId(null); setDismissReason(""); }}
                          className="text-muted-foreground hover:text-foreground"
                          title="Cancel"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDismissingJobId(job.id)}
                        className="text-muted-foreground hover:text-primary"
                        title="Hide"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {dismissingJobId === job.id && (
                  <div className="mt-2 pt-2 border-t space-y-2">
                    <p className="text-xs text-muted-foreground">Why are you not interested? <span className="opacity-60">(optional — helps improve future searches)</span></p>
                    <div className="flex flex-wrap gap-1">
                      {DISMISS_REASONS.map((reason) => (
                        <button
                          key={reason}
                          onClick={() => dismissJob(job.id, reason)}
                          className="text-xs px-2 py-1 rounded-full border hover:bg-accent transition-colors"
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
                        className="text-xs h-7"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            dismissJob(job.id, dismissReason);
                          }
                        }}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => dismissJob(job.id, dismissReason)}
                      >
                        Hide
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
