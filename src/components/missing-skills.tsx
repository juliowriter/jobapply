"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const LEVELS = ["beginner", "intermediate", "advanced", "expert"];

/** Skills that hide jobs, with a quick way to add the ones the user really has. */
export function MissingSkills({ onRechecked }: { onRechecked: () => void }) {
  const [skills, setSkills] = useState<{ name: string; jobs: number }[]>([]);
  const [adding, setAdding] = useState<string | null>(null);
  const [level, setLevel] = useState("intermediate");
  const [years, setYears] = useState("");
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const unmounted = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/jobs/missing-skills").catch(() => null);
    if (res?.ok) setSkills((await res.json()).skills);
  }, []);

  const onDone = useRef(onRechecked);
  useEffect(() => { onDone.current = onRechecked; });

  const poll = useCallback(async () => {
    let state;
    do {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      if (unmounted.current) return;
      const res = await fetch("/api/jobs/recheck").catch(() => null);
      state = res?.ok ? await res.json() : { status: "running" };
    } while (state.status === "running");
    setRunning(false);
    if (state.status === "completed") {
      const unchecked = state.unchecked > 0 ? ` ${state.unchecked} could not be checked and stay as they were.` : "";
      setMessage({ error: false, text: `Re-check complete: ${state.shown} jobs match, ${state.hidden} are hidden.${unchecked}` });
      onDone.current();
      load();
    } else {
      setMessage({ error: true, text: "The re-check was interrupted. Please try again later." });
    }
  }, [load]);

  useEffect(() => {
    unmounted.current = false;
    load();
    // Pick up a re-check that is still running after a page reload
    fetch("/api/jobs/recheck").then((r) => r.json()).then((s) => {
      if (s.status === "running") { setRunning(true); poll(); }
    }).catch(() => {});
    return () => { unmounted.current = true; };
  }, [load, poll]);

  async function addSkill(name: string) {
    setSaving(true);
    const res = await fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, proficiency: level, yearsUsed: years || null }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setMessage({ error: true, text: `Could not add ${name}. Please try again.` });
      return;
    }
    setAdding(null);
    setYears("");
    setMessage({ error: false, text: `${name} was added to your profile. Re-check your jobs when you're done adding.` });
    load();
  }

  async function recheck() {
    setMessage(null);
    const res = await fetch("/api/jobs/recheck", { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      const data = await res?.json().catch(() => null);
      setMessage({ error: true, text: data?.error || "Could not start the re-check. Please try again." });
      return;
    }
    setRunning(true);
    poll();
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-sm">Often required, not in your profile</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Jobs that need these may be hidden. Click one you have real experience with to add it.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={recheck} disabled={running} className="shrink-0">
            {running ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <RefreshCw className="h-3 w-3 mr-1" />}
            {running ? "Checking..." : "Re-check my jobs (free)"}
          </Button>
        </div>
        {message && (
          <p role="status" className={`text-sm ${message.error ? "text-red-600" : "text-green-700 dark:text-green-400"}`}>{message.text}</p>
        )}
        {skills.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing stands out yet. This list fills up as you run searches.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <button
                key={s.name}
                type="button"
                aria-expanded={adding === s.name}
                onClick={() => setAdding(adding === s.name ? null : s.name)}
                className={`text-xs px-2.5 py-1.5 rounded-full border hover:border-primary ${adding === s.name ? "border-primary bg-accent" : "border-input"}`}
              >
                {s.name} <span className="text-muted-foreground">({s.jobs} jobs)</span>
              </button>
            ))}
          </div>
        )}
        {adding && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{adding}</span>
            <select
              aria-label="Level"
              className="h-9 rounded-md border border-input bg-background px-2 text-sm capitalize"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <Input
              aria-label="Years of experience" type="number" min={0} max={80} placeholder="Years"
              className="h-9 w-24" value={years} onChange={(e) => setYears(e.target.value)}
            />
            <Button type="button" size="sm" disabled={saving} onClick={() => addSkill(adding)}>I have this, add it</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(null)}>Cancel</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
