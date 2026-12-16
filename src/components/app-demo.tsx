"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Briefcase,
  Search,
  FileText,
  ClipboardList,
  User,
  Upload,
  Sparkles,
  CheckCircle2,
  Coins,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STEP_DURATION = 5000;

const STEPS = [
  { label: "Import Your Resume", navIndex: 1 },
  { label: "Configure Your Search", navIndex: 2 },
  { label: "AI Finds Your Matches", navIndex: 3 },
  { label: "Generate Tailored Resume", navIndex: 4 },
  { label: "Track Your Applications", navIndex: 5 },
];

const NAV_ITEMS = [
  { icon: Briefcase, label: "Dashboard" },
  { icon: User, label: "Profile" },
  { icon: Search, label: "Searches" },
  { icon: Briefcase, label: "Jobs" },
  { icon: FileText, label: "Documents" },
  { icon: ClipboardList, label: "Applications" },
  { icon: Coins, label: "Credits" },
];

// ---------------------------------------------------------------------------
// Typing effect hook
// ---------------------------------------------------------------------------
function useTyping(text: string, active: boolean, delay = 0, speed = 50) {
  const [displayed, setDisplayed] = useState("");

  useEffect(() => {
    if (!active) {
      setDisplayed("");
      return;
    }
    let i = 0;
    const timeout = setTimeout(() => {
      const interval = setInterval(() => {
        i++;
        setDisplayed(text.slice(0, i));
        if (i >= text.length) clearInterval(interval);
      }, speed);
      return () => clearInterval(interval);
    }, delay);
    return () => clearTimeout(timeout);
  }, [text, active, delay, speed]);

  return displayed;
}

// ---------------------------------------------------------------------------
// Sequenced reveal hook — returns how many items to show
// ---------------------------------------------------------------------------
function useReveal(count: number, active: boolean, interval = 600, delay = 0) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!active) {
      setShown(0);
      return;
    }
    let i = 0;
    const timeout = setTimeout(() => {
      const id = setInterval(() => {
        i++;
        setShown(i);
        if (i >= count) clearInterval(id);
      }, interval);
      return () => clearInterval(id);
    }, delay);
    return () => clearTimeout(timeout);
  }, [count, active, interval, delay]);

  return shown;
}

// ---------------------------------------------------------------------------
// Progress bar hook
// ---------------------------------------------------------------------------
function useProgress(active: boolean, duration = 2500, delay = 0) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (!active) {
      setPct(0);
      return;
    }
    const timeout = setTimeout(() => {
      const start = Date.now();
      const id = setInterval(() => {
        const elapsed = Date.now() - start;
        const p = Math.min(100, (elapsed / duration) * 100);
        setPct(p);
        if (p >= 100) clearInterval(id);
      }, 30);
      return () => clearInterval(id);
    }, delay);
    return () => clearTimeout(timeout);
  }, [active, duration, delay]);

  return pct;
}

// ---------------------------------------------------------------------------
// Step 1: Import Resume
// ---------------------------------------------------------------------------
function Step1({ active }: { active: boolean }) {
  const progress = useProgress(active, 2000, 400);
  const skills = useReveal(4, active, 400, 2600);

  const stages = ["Reading PDF...", "Extracting with AI...", "Saving to profile..."];
  const stageIdx = progress < 40 ? 0 : progress < 75 ? 1 : progress < 100 ? 2 : 2;
  const done = progress >= 100;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Profile</h3>
        <span className="text-[10px] text-muted-foreground">Import Resume</span>
      </div>

      {/* Upload area */}
      <div
        className={cn(
          "border-2 border-dashed rounded-lg p-4 text-center transition-all duration-500",
          active && progress > 0 ? "border-primary bg-primary/5" : "border-border"
        )}
      >
        {!done ? (
          <>
            <Upload className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">
              {progress > 0 ? stages[stageIdx] : "Drop your resume PDF here"}
            </p>
            {progress > 0 && (
              <div className="mt-2 h-1.5 bg-secondary rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center gap-1.5 text-green-600">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-xs font-medium">Resume imported successfully</span>
          </div>
        )}
      </div>

      {/* Populated fields */}
      {done && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="flex-1 h-8 rounded border bg-white px-2 flex items-center text-xs">
              Sarah Johnson
            </div>
            <div className="flex-1 h-8 rounded border bg-white px-2 flex items-center text-xs">
              Senior Developer
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["React", "TypeScript", "Node.js", "AWS"].slice(0, skills).map((s) => (
              <Badge key={s} variant="secondary" className="text-[10px] px-2 py-0">
                {s}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: Configure Search
// ---------------------------------------------------------------------------
function Step2({ active }: { active: boolean }) {
  const title1 = useTyping("React Developer", active, 300, 60);
  const title2 = useTyping("Frontend Engineer", active, 1500, 60);
  const checks = useReveal(3, active, 400, 2800);
  const showButton = useReveal(1, active, 1, 3800);

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Search Configuration</h3>
        <span className="text-[10px] text-muted-foreground">New Search</span>
      </div>

      {/* Job titles */}
      <div>
        <label className="text-[10px] text-muted-foreground">Job Titles</label>
        <div className="mt-1 rounded border bg-white p-2 text-xs min-h-[40px] font-mono">
          {title1}
          {title1.length >= "React Developer".length && (
            <>
              {"\n"}
              {title2}
            </>
          )}
          {title2.length < "Frontend Engineer".length && (
            <span className="animate-cursor">|</span>
          )}
        </div>
      </div>

      {/* Location */}
      <div>
        <label className="text-[10px] text-muted-foreground">Location</label>
        <div className="mt-1 h-8 rounded border bg-white px-2 flex items-center text-xs">
          Remote, United States
        </div>
      </div>

      {/* Work type checkboxes */}
      <div className="flex gap-4">
        {["Remote", "Hybrid", "Onsite"].map((type, i) => (
          <label key={type} className="flex items-center gap-1.5 text-xs">
            <div
              className={cn(
                "w-3.5 h-3.5 rounded border transition-all duration-300",
                i < checks
                  ? i === 2
                    ? "border-muted-foreground bg-white"
                    : "border-primary bg-primary"
                  : "border-muted-foreground bg-white"
              )}
            >
              {i < checks && i < 2 && (
                <svg viewBox="0 0 14 14" className="text-white">
                  <path d="M3 7l3 3 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              )}
            </div>
            {type}
          </label>
        ))}
      </div>

      {/* Run search button */}
      {showButton > 0 && (
        <div className="pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded text-xs font-medium animate-pulse">
            <Search className="h-3 w-3" />
            Run Search
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3: AI Finds Matches
// ---------------------------------------------------------------------------
function Step3({ active }: { active: boolean }) {
  const progress = useProgress(active, 2000, 200);
  const cards = useReveal(3, active, 500, 2400);

  const jobs = [
    { title: "Senior React Developer", company: "Acme Corp", score: 92, time: "2h ago" },
    { title: "Frontend Tech Lead", company: "StartupX", score: 87, time: "5h ago" },
    { title: "Full Stack Engineer", company: "BigCo", score: 74, time: "1d ago" },
  ];

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Job Listings</h3>
        <span className="text-[10px] text-muted-foreground">
          {progress >= 100 ? "14 matches found" : "Searching..."}
        </span>
      </div>

      {/* Progress */}
      {progress < 100 && (
        <div>
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">
            {progress < 30 ? "Searching for jobs..." : progress < 60 ? "Scoring by relevance..." : progress < 90 ? "AI evaluation..." : "Finalizing..."}
          </p>
        </div>
      )}

      {/* Job cards */}
      {progress >= 100 && (
        <div className="space-y-2">
          {jobs.slice(0, cards).map((job) => (
            <div key={job.title} className="p-2.5 rounded-lg border bg-white shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-semibold">{job.title}</p>
                  <p className="text-[10px] text-muted-foreground">{job.company} &middot; Remote &middot; {job.time}</p>
                </div>
                <Badge
                  className={cn(
                    "text-[10px] border-0",
                    job.score >= 80 ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
                  )}
                >
                  {job.score}%
                </Badge>
              </div>
              {job.score >= 80 && cards >= 1 && (
                <div className="flex items-center gap-1 mt-1.5 text-[10px] text-green-700">
                  <Sparkles className="h-2.5 w-2.5" />
                  [AI] Strong match for your skills
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4: Generate Resume
// ---------------------------------------------------------------------------
function Step4({ active }: { active: boolean }) {
  const showClick = useReveal(1, active, 1, 500);
  const progress = useProgress(active, 1800, 1000);
  const done = progress >= 100;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Senior React Developer</h3>
        <Badge variant="secondary" className="text-[10px]">Acme Corp</Badge>
      </div>

      {/* Job info */}
      <div className="p-2.5 rounded border bg-slate-50 text-[10px] text-muted-foreground">
        Remote &middot; $150k-180k &middot; Posted 2h ago
      </div>

      {/* Generate button or progress */}
      {showClick === 0 && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded text-xs font-medium">
          <FileText className="h-3 w-3" />
          Generate Resume
        </div>
      )}

      {showClick > 0 && !done && (
        <div>
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">
            {progress < 40 ? "Analyzing job requirements..." : progress < 70 ? "Generating ATS-optimized resume..." : "Finalizing document..."}
          </p>
        </div>
      )}

      {/* Resume preview */}
      {done && (
        <div className="rounded-lg border bg-white p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Resume v1</span>
            <Badge className="bg-green-100 text-green-800 border-0 text-[10px]">ATS: PASS</Badge>
          </div>
          <div className="space-y-1.5">
            <div className="h-2 bg-foreground/80 rounded w-2/3" />
            <div className="h-1.5 bg-muted rounded w-full" />
            <div className="h-1.5 bg-muted rounded w-5/6" />
            <div className="h-1.5 bg-muted rounded w-4/5" />
          </div>
          <div className="flex gap-2 pt-1">
            <div className="inline-flex items-center gap-1 px-2 py-1 bg-primary text-primary-foreground rounded text-[10px] font-medium">
              Download PDF
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 5: Track Applications
// ---------------------------------------------------------------------------
function Step5({ active }: { active: boolean }) {
  const stages = useReveal(5, active, 600, 300);

  const pipeline = [
    { label: "Interested", count: 8, color: "bg-slate-200" },
    { label: "Applied", count: 5, color: "bg-blue-200" },
    { label: "Interview", count: 3, color: "bg-yellow-200" },
    { label: "Offer", count: 1, color: "bg-green-200" },
  ];

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Applications</h3>
        <span className="text-[10px] text-muted-foreground">17 total</span>
      </div>

      {/* Pipeline bar */}
      <div className="flex h-6 rounded-full overflow-hidden bg-secondary">
        {pipeline.map((stage, i) => (
          <div
            key={stage.label}
            className={cn("transition-all duration-700 flex items-center justify-center", stage.color)}
            style={{
              width: i < Math.min(stages, 4) ? `${(stage.count / 17) * 100}%` : "0%",
            }}
          >
            {i < Math.min(stages, 4) && (
              <span className="text-[9px] font-medium truncate px-1">{stage.count}</span>
            )}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-[10px]">
        {pipeline.map((stage, i) => (
          <div key={stage.label} className="flex items-center gap-1">
            <div className={cn("w-2 h-2 rounded-full", stage.color)} />
            <span className={cn("transition-opacity duration-300", i < Math.min(stages, 4) ? "opacity-100" : "opacity-30")}>
              {stage.label}
            </span>
          </div>
        ))}
      </div>

      {/* Recent apps */}
      {stages >= 5 && (
        <div className="space-y-1.5">
          {[
            { title: "Senior React Dev", company: "Acme Corp", status: "Interview", statusColor: "bg-yellow-100 text-yellow-800" },
            { title: "Frontend Lead", company: "StartupX", status: "Applied", statusColor: "bg-blue-100 text-blue-800" },
          ].map((app) => (
            <div key={app.title} className="flex items-center justify-between p-2 rounded border bg-white">
              <div>
                <p className="text-[11px] font-medium">{app.title}</p>
                <p className="text-[10px] text-muted-foreground">{app.company}</p>
              </div>
              <Badge className={cn("text-[9px] border-0", app.statusColor)}>{app.status}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main AppDemo component
// ---------------------------------------------------------------------------
export default function AppDemo() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  const advance = useCallback(() => {
    setStep((s) => (s + 1) % STEPS.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(advance, STEP_DURATION);
    return () => clearInterval(id);
  }, [paused, advance]);

  function goTo(i: number) {
    setStep(i);
    setPaused(true);
    // Resume auto-play after 10s
    setTimeout(() => setPaused(false), 10000);
  }

  const activeNav = STEPS[step].navIndex;
  const stepComponents = [Step1, Step2, Step3, Step4, Step5];

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Browser chrome */}
      <div className="bg-white rounded-xl shadow-2xl border overflow-hidden">
        {/* Title bar */}
        <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border-b">
          <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
          <span className="ml-2 text-[10px] text-muted-foreground">
            jobapply.tayon.ai
          </span>
        </div>

        {/* App layout */}
        <div className="flex min-h-[320px] sm:min-h-[360px]">
          {/* Sidebar */}
          <div className="hidden sm:flex flex-col w-40 border-r bg-slate-50/50 py-3 px-2">
            {/* Logo */}
            <div className="flex items-center gap-1.5 px-2 mb-3">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary">
                <Briefcase className="h-3 w-3 text-primary-foreground" />
              </div>
              <span className="text-xs font-bold">JobApply</span>
            </div>

            {/* Nav */}
            <div className="space-y-0.5">
              {NAV_ITEMS.map((item, i) => (
                <div
                  key={item.label}
                  className={cn(
                    "flex items-center gap-2 px-2 py-1.5 rounded text-[11px] transition-colors duration-300",
                    i === activeNav
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground"
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </div>
              ))}
            </div>
          </div>

          {/* Main content */}
          <div className="flex-1 relative overflow-hidden">
            {stepComponents.map((StepComp, i) => (
              <div
                key={i}
                className={cn(
                  "absolute inset-0 transition-all duration-500",
                  i === step
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-4 pointer-events-none"
                )}
              >
                <StepComp active={i === step} />
              </div>
            ))}
          </div>
        </div>

        {/* Bottom bar: step label + dots */}
        <div className="flex items-center justify-between px-4 py-3 border-t bg-slate-50/50">
          <p className="text-xs font-medium text-foreground">
            {STEPS[step].label}
          </p>
          <div className="flex gap-1.5">
            {STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                className={cn(
                  "w-2 h-2 rounded-full transition-all duration-300",
                  i === step ? "bg-primary w-4" : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
