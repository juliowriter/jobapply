"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, AlertCircle } from "lucide-react";

interface SearchStepProps {
  onComplete: () => void;
  onSkip: () => void;
  userProfile?: {
    currentTitle?: string;
    location?: string;
    preferredWorkType?: string;
  };
}

export function SearchStep({ onComplete, onSkip, userProfile }: SearchStepProps) {
  const [name, setName] = useState("My First Search");
  const [jobTitles, setJobTitles] = useState("");
  const [locations, setLocations] = useState("");
  const [workTypes, setWorkTypes] = useState<string[]>(["remote"]);
  const [excludeClearance, setExcludeClearance] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (userProfile?.currentTitle) {
      setJobTitles(userProfile.currentTitle);
    }
    if (userProfile?.location) {
      setLocations(userProfile.location + "\nRemote");
    } else {
      setLocations("Remote");
    }
    if (userProfile?.preferredWorkType && userProfile.preferredWorkType !== "any") {
      setWorkTypes([userProfile.preferredWorkType]);
    }
  }, [userProfile]);

  function toggleWorkType(type: string) {
    setWorkTypes((prev) =>
      prev.includes(type)
        ? prev.filter((t) => t !== type)
        : [...prev, type]
    );
  }

  async function handleSave() {
    const titles = jobTitles
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean);

    if (titles.length === 0) {
      setError("Please enter at least one job title.");
      return;
    }

    setSaving(true);
    setError("");

    const locs = locations
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/search-configs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          jobTitles: titles,
          locations: locs.length > 0 ? locs : undefined,
          workTypes: workTypes.length > 0 ? workTypes : undefined,
          excludeClearanceJobs: excludeClearance,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to create search config");
        setSaving(false);
        return;
      }

      onComplete();
    } catch {
      setError("Connection error. Please try again.");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-semibold">Create Your First Search</h3>
        <p className="text-muted-foreground mt-1">
          Tell us what kind of jobs you&apos;re looking for. You can create more searches later.
        </p>
      </div>

      <div className="space-y-4 max-w-md mx-auto">
        <div>
          <label className="text-sm font-medium">Search Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Remote Backend Roles"
          />
        </div>

        <div>
          <label className="text-sm font-medium">Job Titles</label>
          <p className="text-xs text-muted-foreground mb-1">One per line. These are the titles we&apos;ll search for.</p>
          <Textarea
            value={jobTitles}
            onChange={(e) => setJobTitles(e.target.value)}
            placeholder={"Senior Software Engineer\nStaff Engineer\nBackend Developer"}
            rows={3}
          />
        </div>

        <div>
          <label className="text-sm font-medium">Locations</label>
          <p className="text-xs text-muted-foreground mb-1">One per line. Include &quot;Remote&quot; for remote jobs.</p>
          <Textarea
            value={locations}
            onChange={(e) => setLocations(e.target.value)}
            placeholder={"Remote\nNew York, NY\nSan Francisco, CA"}
            rows={3}
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Work Type</label>
          <div className="flex flex-wrap gap-3">
            {["remote", "hybrid", "onsite"].map((type) => (
              <label key={type} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workTypes.includes(type)}
                  onChange={() => toggleWorkType(type)}
                  className="rounded"
                />
                <span className="text-sm capitalize">{type}</span>
              </label>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={excludeClearance}
            onChange={(e) => setExcludeClearance(e.target.checked)}
            className="rounded"
          />
          <span className="text-sm">Exclude jobs requiring security clearance</span>
        </label>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm max-w-md mx-auto">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex justify-between max-w-md mx-auto">
        <Button variant="ghost" onClick={onSkip} className="text-muted-foreground">
          Skip for now
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating...
            </>
          ) : (
            "Create Search"
          )}
        </Button>
      </div>
    </div>
  );
}
