"use client";

import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ProgressSteps } from "@/components/ui/progress-steps";
import { Upload, PenLine, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useCreditRates } from "@/hooks/use-credit-rates";

interface ProfileStepProps {
  onComplete: (profile: { currentTitle?: string; location?: string; preferredWorkType?: string }) => void;
  onSkip: () => void;
}

type Mode = "choose" | "upload" | "manual";

interface ImportSummary {
  profileUpdated: boolean;
  skillsAdded: number;
  skillsSkipped: number;
  experienceAdded: number;
  educationAdded: number;
}

export function ProfileStep({ onComplete, onSkip }: ProfileStepProps) {
  const { getRateCredits } = useCreditRates();
  const [mode, setMode] = useState<Mode>("choose");
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Manual form state
  const [currentTitle, setCurrentTitle] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [location, setLocation] = useState("");
  const [preferredWorkType, setPreferredWorkType] = useState("remote");
  const [professionalSummary, setProfessionalSummary] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleFileUpload(file: File) {
    setUploading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/profile/import-resume?onboarding=1", {
        method: "POST",
        body: formData,
      });

      if (res.status === 402) {
        setError(`Insufficient credits. You need ${getRateCredits("resume_import")} credits to import a resume.`);
        setUploading(false);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to import resume");
        setUploading(false);
        return;
      }

      setSummary(data.summary);
      setUploading(false);
      window.dispatchEvent(new Event("credits-updated"));

      // Fetch profile to get currentTitle and location for search step
      const profileRes = await fetch("/api/profile");
      if (profileRes.ok) {
        const profile = await profileRes.json();
        // Store for passing to onComplete
        setCurrentTitle(profile.currentTitle || "");
        setLocation(profile.location || "");
        setPreferredWorkType(profile.preferredWorkType || "remote");
      }
    } catch {
      setError("Connection error. Please try again.");
      setUploading(false);
    }
  }

  async function handleManualSave() {
    setSaving(true);
    setError("");

    const body: Record<string, unknown> = {};
    if (currentTitle) body.currentTitle = currentTitle;
    if (yearsExperience) body.yearsExperience = parseInt(yearsExperience);
    if (location) body.location = location;
    if (preferredWorkType) body.preferredWorkType = preferredWorkType;
    if (professionalSummary) body.professionalSummary = professionalSummary;

    if (Object.keys(body).length === 0) {
      onComplete({ currentTitle, location, preferredWorkType });
      return;
    }

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save profile");
        setSaving(false);
        return;
      }

      onComplete({ currentTitle, location, preferredWorkType });
    } catch {
      setError("Connection error. Please try again.");
      setSaving(false);
    }
  }

  // Show import success
  if (summary) {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
          </div>
          <h3 className="text-xl font-semibold">Resume Imported Successfully</h3>
          <p className="text-muted-foreground mt-1">Here&apos;s what we extracted:</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Profile updated</span>
                <span className="font-medium">{summary.profileUpdated ? "Yes" : "No"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Skills added</span>
                <span className="font-medium">{summary.skillsAdded}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Experience entries</span>
                <span className="font-medium">{summary.experienceAdded}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Education entries</span>
                <span className="font-medium">{summary.educationAdded}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground text-center">
          You can edit these details anytime in your Profile page.
        </p>

        <div className="flex justify-center">
          <Button onClick={() => onComplete({ currentTitle, location, preferredWorkType })} size="lg">
            Continue
          </Button>
        </div>
      </div>
    );
  }

  // Upload mode
  if (mode === "upload") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="text-xl font-semibold">Upload Your Resume</h3>
          <p className="text-muted-foreground mt-1">
            We&apos;ll use AI to extract your profile, skills, experience, and education.
          </p>
          <p className="text-xs text-muted-foreground mt-1">PDF format, max 5MB.</p>
        </div>

        {uploading ? (
          <div className="space-y-4">
            <ProgressSteps
              steps={[
                { label: "Reading PDF", duration: 5000 },
                { label: "Extracting with AI", duration: 25000 },
                { label: "Saving to profile", duration: 5000 },
              ]}
              isActive={true}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
            >
              <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="font-medium">Click to select a PDF file</p>
              <p className="text-sm text-muted-foreground mt-1">or drag and drop</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-between">
          <Button variant="ghost" onClick={() => { setMode("choose"); setError(""); }}>
            Back
          </Button>
          <Button variant="ghost" onClick={onSkip}>
            Skip for now
          </Button>
        </div>
      </div>
    );
  }

  // Manual mode
  if (mode === "manual") {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="text-xl font-semibold">Tell us about yourself</h3>
          <p className="text-muted-foreground mt-1">
            Fill in the basics to help us find and match jobs for you.
          </p>
        </div>

        <div className="space-y-4 max-w-md mx-auto">
          <div>
            <label className="text-sm font-medium">Current Job Title</label>
            <Input
              placeholder="e.g. Senior Software Engineer"
              value={currentTitle}
              onChange={(e) => setCurrentTitle(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="text-sm font-medium">Years of Experience</label>
            <Input
              type="number"
              placeholder="e.g. 5"
              value={yearsExperience}
              onChange={(e) => setYearsExperience(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Location</label>
            <Input
              placeholder="e.g. San Francisco, CA"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Preferred Work Type</label>
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={preferredWorkType}
              onChange={(e) => setPreferredWorkType(e.target.value)}
            >
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
              <option value="any">Any</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium">Professional Summary</label>
            <Textarea
              placeholder="Brief description of your background and what you're looking for..."
              value={professionalSummary}
              onChange={(e) => setProfessionalSummary(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-between">
          <Button variant="ghost" onClick={() => { setMode("choose"); setError(""); }}>
            Back
          </Button>
          <Button onClick={handleManualSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save & Continue"
            )}
          </Button>
        </div>
      </div>
    );
  }

  // Choose mode (default)
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-semibold">Set Up Your Profile</h3>
        <p className="text-muted-foreground mt-1">
          Your profile helps us match you with the right jobs and generate tailored resumes.
        </p>
      </div>

      <div className="grid gap-4 max-w-lg mx-auto">
        <Card
          className="cursor-pointer hover:shadow-md hover:border-primary/50 transition-all"
          onClick={() => setMode("upload")}
        >
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Upload className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">Upload Resume (PDF)</CardTitle>
                <CardDescription>
                  AI extracts your info automatically
                </CardDescription>
              </div>
            </div>
          </CardHeader>
        </Card>

        <Card
          className="cursor-pointer hover:shadow-md hover:border-primary/50 transition-all"
          onClick={() => setMode("manual")}
        >
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <PenLine className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">Fill In Manually</CardTitle>
                <CardDescription>
                  Enter your basic info directly
                </CardDescription>
              </div>
            </div>
          </CardHeader>
        </Card>
      </div>

      <div className="flex justify-center">
        <Button variant="ghost" onClick={onSkip} className="text-muted-foreground">
          Skip for now
        </Button>
      </div>
    </div>
  );
}
