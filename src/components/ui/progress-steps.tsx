"use client";

import { useEffect, useState, useRef } from "react";
import { cn } from "@/lib/utils";

interface ProgressStep {
  label: string;
  duration: number;
}

interface ProgressStepsProps {
  steps: ProgressStep[];
  isActive: boolean;
  className?: string;
}

export function ProgressSteps({ steps, isActive, className }: ProgressStepsProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [overallPercent, setOverallPercent] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [visible, setVisible] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);
  const wasActiveRef = useRef(false);

  const totalDuration = steps.reduce((sum, s) => sum + s.duration, 0);

  useEffect(() => {
    if (isActive && !wasActiveRef.current) {
      // Starting
      wasActiveRef.current = true;
      setCurrentStepIndex(0);
      setOverallPercent(0);
      setCompleted(false);
      setVisible(true);
      startTimeRef.current = Date.now();

      intervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current;
        let accumulated = 0;
        let stepIdx = 0;

        for (let i = 0; i < steps.length; i++) {
          if (elapsed < accumulated + steps[i].duration) {
            stepIdx = i;
            break;
          }
          accumulated += steps[i].duration;
          if (i === steps.length - 1) stepIdx = i;
        }

        setCurrentStepIndex(stepIdx);

        const stepElapsed = elapsed - accumulated;
        const stepDuration = steps[stepIdx].duration;
        let progress = Math.min(stepElapsed / stepDuration, 1);

        // Last step: asymptotically approach 95%
        if (stepIdx === steps.length - 1 && progress > 0.85) {
          progress = 0.85 + 0.1 * (1 - Math.exp(-(progress - 0.85) * 10));
        }

        let completedDuration = 0;
        for (let i = 0; i < stepIdx; i++) {
          completedDuration += steps[i].duration;
        }
        completedDuration += steps[stepIdx].duration * progress;
        setOverallPercent(Math.min((completedDuration / totalDuration) * 100, 99));
      }, 200);
    } else if (!isActive && wasActiveRef.current) {
      // Completed
      wasActiveRef.current = false;
      if (intervalRef.current) clearInterval(intervalRef.current);
      setOverallPercent(100);
      setCompleted(true);
      setTimeout(() => setVisible(false), 800);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isActive, steps, totalDuration]);

  if (!visible) return null;

  return (
    <div className={cn(
      "space-y-1.5 transition-opacity duration-500",
      completed && "opacity-0",
      className
    )}>
      <div className="h-1 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 ease-out",
            completed ? "bg-green-500" : "bg-primary"
          )}
          style={{ width: `${overallPercent}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {steps[currentStepIndex].label}...
      </p>
    </div>
  );
}
