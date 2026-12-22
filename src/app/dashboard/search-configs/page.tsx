"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Save, Play, Pause, AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { ProgressSteps } from "@/components/ui/progress-steps";
import { useCreditRates } from "@/hooks/use-credit-rates";

const JOB_SEARCH_STEPS = [
  { label: "Searching for jobs", duration: 20000 },
  { label: "Scoring and ranking", duration: 15000 },
  { label: "AI evaluation of matches", duration: 40000 },
  { label: "Saving results", duration: 10000 },
];

interface SearchConfig {
  id: number;
  name: string;
  isActive: boolean;
  jobTitles: string[];
  locations: string[];
  workTypes: string[];
  keywords: string[];
  excludedKeywords: string[];
  minSalary: number | null;
  maxSalary: number | null;
  excludeClearanceJobs: boolean;
  aiInstructions: string | null;
  requirementLevel: string;
  lastSearchedAt: string | null;
}

export default function SearchConfigsPage() {
  const router = useRouter();
  const { getSearchRange } = useCreditRates();
  const [configs, setConfigs] = useState<SearchConfig[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [searchingId, setSearchingId] = useState<number | null>(null);
  const [searchResult, setSearchResult] = useState("");
  const [searchProgress, setSearchProgress] = useState("");
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const [suggestions, setSuggestions] = useState<{ title: string; group: string }[]>([]);
  const suggestionsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [form, setForm] = useState({
    name: "",
    jobTitles: "",
    locations: "",
    workTypes: ["remote"] as string[],
    keywords: "",
    excludedKeywords: "",
    minSalary: "",
    maxSalary: "",
    excludeClearanceJobs: true,
    aiInstructions: "",
    requirementLevel: "balanced",
  });

  useEffect(() => {
    fetchConfigs();
  }, []);

  async function fetchConfigs() {
    const res = await fetch("/api/search-configs");
    if (res.ok) setConfigs(await res.json());
    else setSearchResult("Error: Could not load your searches. Please refresh the page.");
  }

  const fetchSuggestions = useCallback((titles: string) => {
    if (suggestionsTimer.current) clearTimeout(suggestionsTimer.current);
    const lines = titles.split("\n").map((s) => s.trim()).filter(Boolean);
    if (lines.length === 0) { setSuggestions([]); return; }
    suggestionsTimer.current = setTimeout(async () => {
      try {
        const q = encodeURIComponent(lines[0]);
        const exclude = encodeURIComponent(lines.join("\n"));
        const res = await fetch(`/api/job-titles/suggestions?q=${q}&exclude=${exclude}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {}
    }, 400);
  }, []);

  async function saveConfig() {
    const body = {
      name: form.name,
      jobTitles: form.jobTitles.split("\n").map((s) => s.trim()).filter(Boolean),
      locations: form.locations.split("\n").map((s) => s.trim()).filter(Boolean),
      workTypes: form.workTypes,
      keywords: form.keywords.split(",").map((s) => s.trim()).filter(Boolean),
      excludedKeywords: form.excludedKeywords.split(",").map((s) => s.trim()).filter(Boolean),
      minSalary: form.minSalary ? parseInt(form.minSalary) : null,
      maxSalary: form.maxSalary ? parseInt(form.maxSalary) : null,
      excludeClearanceJobs: form.excludeClearanceJobs,
      aiInstructions: form.aiInstructions || null,
      requirementLevel: form.requirementLevel,
    };

    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `/api/search-configs/${editingId}` : "/api/search-configs";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      resetForm();
      fetchConfigs();
    } else {
      const data = await res.json().catch(() => ({}));
      setSearchResult(`Error: ${data.error || "Could not save the search"}`);
    }
  }

  function editConfig(config: SearchConfig) {
    setEditingId(config.id);
    setForm({
      name: config.name,
      jobTitles: (config.jobTitles || []).join("\n"),
      locations: (config.locations || []).join("\n"),
      workTypes: config.workTypes || ["remote"],
      keywords: (config.keywords || []).join(", "),
      excludedKeywords: (config.excludedKeywords || []).join(", "),
      minSalary: config.minSalary?.toString() || "",
      maxSalary: config.maxSalary?.toString() || "",
      excludeClearanceJobs: config.excludeClearanceJobs !== false,
      aiInstructions: config.aiInstructions || "",
      requirementLevel: config.requirementLevel || "balanced",
    });
    setShowForm(true);
    const titles = (config.jobTitles || []).join("\n");
    if (titles) fetchSuggestions(titles);
  }

  async function deleteConfig(id: number) {
    const res = await fetch(`/api/search-configs/${id}`, { method: "DELETE" });
    if (!res.ok) setSearchResult("Error: Could not delete the search");
    fetchConfigs();
  }

  async function toggleActive(config: SearchConfig) {
    const res = await fetch(`/api/search-configs/${config.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !config.isActive }),
    });
    if (!res.ok) setSearchResult("Error: Could not update the search");
    fetchConfigs();
  }

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  function startSearchPolling(configId: number) {
    if (pollingRef.current) clearInterval(pollingRef.current);

    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/search/status?configId=${configId}`);
        if (!res.ok && res.status !== 404) return;
        const status = res.ok ? await res.json() : { status: "idle" };

        if (status.status === "idle") {
          // Acknowledged in another tab, or the search was deleted: nothing left to wait for
          if (pollingRef.current) clearInterval(pollingRef.current);
          pollingRef.current = null;
          setSearchingId(null);
          setSearchProgress("");
          fetchConfigs();
        } else if (status.status === "running") {
          setSearchProgress("Searching...");
        } else if (status.status === "completed" || status.status === "failed") {
          if (pollingRef.current) clearInterval(pollingRef.current);
          pollingRef.current = null;
          setSearchingId(null);
          setSearchProgress("");

          if (status.status === "completed" && status.result) {
            const r = status.result;
            if (r.totalNew > 0) {
              // Clear search status then redirect
              fetch("/api/jobs/search", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ searchConfigId: configId }),
              }).catch(() => {});
              window.dispatchEvent(new Event("credits-updated"));
              router.push("/dashboard/jobs");
              return;
            }
            setSearchResult(`noResults:${configId}`);
          } else {
            const errMsg = status.result?.error || "Search failed";
            setSearchResult(`Error: ${errMsg}`);
          }

          // Clear search status
          fetch("/api/jobs/search", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ searchConfigId: configId }),
          }).catch(() => {});

          fetchConfigs();
          window.dispatchEvent(new Event("credits-updated"));
        }
      } catch {
        // Polling error — keep trying
      }
    }, 5000);
  }

  async function runSearchNow(configId: number) {
    setSearchingId(configId);
    setSearchResult("");
    setSearchProgress("Starting search...");
    try {
      const res = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ searchConfigId: configId }),
      });
      const data = await res.json();
      if (res.ok || res.status === 409) {
        // Search started (or already running) — poll for completion
        startSearchPolling(configId);
      } else if (res.status === 402) {
        setSearchResult(`insufficient:${data.error}`);
        setSearchingId(null);
        setSearchProgress("");
      } else {
        setSearchResult(`Error: ${data.error}`);
        setSearchingId(null);
        setSearchProgress("");
      }
    } catch {
      setSearchResult("Error: Search failed to start");
      setSearchingId(null);
      setSearchProgress("");
    }
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({
      name: "", jobTitles: "", locations: "", workTypes: ["remote"],
      keywords: "", excludedKeywords: "", minSalary: "", maxSalary: "",
      excludeClearanceJobs: true, aiInstructions: "", requirementLevel: "balanced",
    });
    setSuggestions([]);
  }

  function toggleWorkType(type: string) {
    setForm((f) => ({
      ...f,
      workTypes: f.workTypes.includes(type)
        ? f.workTypes.filter((t) => t !== type)
        : [...f.workTypes, type],
    }));
  }


  return (
    <div className="max-w-4xl space-y-4 md:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl md:text-3xl font-bold">Search Configurations</h1>
        <Button size="sm" onClick={() => { setShowForm(true); setEditingId(null); }}>
          <Plus className="h-4 w-4 mr-1" />
          New Search
        </Button>
      </div>

      {searchingId !== null && searchProgress && (
        <div className="flex items-center gap-2 p-3 rounded-md text-sm bg-blue-50 border border-blue-200 text-blue-800">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>{searchProgress}</span>
        </div>
      )}

      {searchResult && (
        <div className={`p-3 rounded-md text-sm ${
          searchResult.startsWith("insufficient:") ? "bg-yellow-50 border border-yellow-200 text-yellow-800"
          : searchResult.startsWith("noResults:") ? "bg-amber-50 border border-amber-200 text-amber-800"
          : "bg-muted"
        }`}>
          {searchResult.startsWith("insufficient:")
            ? <>Insufficient credits. <Link href="/dashboard/credits" className="underline font-medium">Buy Credits</Link></>
            : searchResult.startsWith("noResults:")
            ? <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">No new jobs found.</p>
                  <p className="mt-1">Try widening your search by adding more job titles, removing excluded keywords, or adjusting location and work type filters.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => {
                      const configId = parseInt(searchResult.split(":")[1]);
                      const config = configs.find((c) => c.id === configId);
                      if (config) editConfig(config);
                      setSearchResult("");
                    }}
                  >
                    Edit Search Config
                  </Button>
                </div>
              </div>
            : searchResult}
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? "Edit Search" : "New Search Configuration"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Search Name</label>
              <Input
                placeholder="e.g. Staff Engineer Remote"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Job Titles (one per line)</label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder={"Staff Software Engineer\nLead Software Engineer\nSoftware Architect"}
                value={form.jobTitles}
                onChange={(e) => {
                  setForm({ ...form, jobTitles: e.target.value });
                  fetchSuggestions(e.target.value);
                }}
              />
              {suggestions.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-muted-foreground mb-1.5">Related titles (click to add):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs text-primary hover:bg-primary/10 transition-colors"
                        onClick={() => {
                          const newTitles = form.jobTitles
                            ? form.jobTitles.trimEnd() + "\n" + s.title
                            : s.title;
                          setForm({ ...form, jobTitles: newTitles });
                          fetchSuggestions(newTitles);
                        }}
                      >
                        + {s.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className="text-sm font-medium">Locations (one per line, include &quot;Remote&quot; if desired)</label>
              <textarea
                className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder={"Remote\nOrlando, FL"}
                value={form.locations}
                onChange={(e) => setForm({ ...form, locations: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Work Type</label>
              <div className="flex gap-3 mt-1">
                {["remote", "hybrid", "onsite"].map((type) => (
                  <label key={type} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      checked={form.workTypes.includes(type)}
                      onChange={() => toggleWorkType(type)}
                    />
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Include Keywords (comma-separated)</label>
                <Input
                  placeholder="Java, distributed systems, microservices"
                  value={form.keywords}
                  onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Exclude Keywords (comma-separated)</label>
                <Input
                  placeholder="junior, intern, entry-level"
                  value={form.excludedKeywords}
                  onChange={(e) => setForm({ ...form, excludedKeywords: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Min Salary (USD/year)</label>
                <Input type="number" placeholder="150000" value={form.minSalary} onChange={(e) => setForm({ ...form, minSalary: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">Max Salary (USD/year)</label>
                <Input type="number" placeholder="300000" value={form.maxSalary} onChange={(e) => setForm({ ...form, maxSalary: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.excludeClearanceJobs}
                  onChange={(e) => setForm({ ...form, excludeClearanceJobs: e.target.checked })}
                />
                <span className="font-medium">Exclude jobs requiring security clearance / US citizenship</span>
              </label>
            </div>
            <div>
              <label htmlFor="requirement-level" className="text-sm font-medium">Must-have requirements</label>
              <p className="text-xs text-muted-foreground mb-1">
                What to do with jobs that require something your profile doesn&apos;t show. &quot;Nice to have&quot; items never count.
              </p>
              <select
                id="requirement-level"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.requirementLevel}
                onChange={(e) => setForm({ ...form, requirementLevel: e.target.value })}
              >
                <option value="strict">Strict: hide jobs with any missing must-have</option>
                <option value="balanced">Balanced: allow one small gap, hide the rest</option>
                <option value="open">Open: show them all and name the gaps</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">
                AI Instructions <span className="text-muted-foreground font-normal">(optional)</span>
              </label>
              <p className="text-xs text-muted-foreground mb-1">
                Custom instructions for the AI job evaluator. Describe your preferences, restrictions, or non-negotiables.
              </p>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder={"e.g., I prefer companies with 50-500 employees. Avoid consulting firms and staffing agencies. I'm interested in fintech and healthcare tech. No travel required. Avoid companies that require on-call rotations."}
                value={form.aiInstructions}
                onChange={(e) => setForm({ ...form, aiInstructions: e.target.value })}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={saveConfig}>
                <Save className="h-4 w-4 mr-1" />
                {editingId ? "Update" : "Create"} Search
              </Button>
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {configs.map((config) => (
        <Card key={config.id}>
          <CardContent className="p-4 md:p-6">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-base md:text-lg">{config.name}</h3>
                    <Badge variant={config.isActive ? "success" : "secondary"}>
                      {config.isActive ? "Active" : "Paused"}
                    </Badge>
                  </div>
                  <div className="mt-2 space-y-1">
                    <p className="text-sm">
                      <span className="font-medium">Titles:</span>{" "}
                      {(config.jobTitles || []).join(", ")}
                    </p>
                    {config.locations && config.locations.length > 0 && (
                      <p className="text-sm">
                        <span className="font-medium">Locations:</span>{" "}
                        {config.locations.join(", ")}
                      </p>
                    )}
                    {config.workTypes && config.workTypes.length > 0 && (
                      <p className="text-sm">
                        <span className="font-medium">Work Types:</span>{" "}
                        {config.workTypes.join(", ")}
                      </p>
                    )}
                    {config.aiInstructions && (
                      <p className="text-sm">
                        <span className="font-medium">AI Instructions:</span>{" "}
                        <span className="text-muted-foreground italic">
                          {config.aiInstructions.length > 120
                            ? config.aiInstructions.substring(0, 120) + "..."
                            : config.aiInstructions}
                        </span>
                      </p>
                    )}
                    {config.lastSearchedAt && (
                      <p className="text-xs md:text-sm text-muted-foreground">
                        Last search: {new Date(config.lastSearchedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => runSearchNow(config.id)}
                  disabled={searchingId !== null}
                >
                  <Play className="h-4 w-4 mr-1" />
                  {searchingId === config.id ? "Searching..." : "Search"}
                  {searchingId === null && <span className="ml-1 text-xs opacity-70">({getSearchRange()} cr)</span>}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => toggleActive(config)}>
                  {config.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => editConfig(config)}>
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => deleteConfig(config.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <ProgressSteps
                steps={JOB_SEARCH_STEPS}
                isActive={searchingId === config.id}
              />
            </div>
          </CardContent>
        </Card>
      ))}

      {configs.length === 0 && !showForm && (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            No search configurations yet. Click &quot;New Search&quot; to create one.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
