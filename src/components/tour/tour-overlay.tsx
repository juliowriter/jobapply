"use client";

import { useEffect, useState, useCallback } from "react";
import { useTour } from "./tour-provider";
import { Button } from "@/components/ui/button";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

interface Position {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function TourOverlay() {
  const { isActive, step, currentStep, totalSteps, nextStep, prevStep, skipTour } = useTour();
  const [targetPos, setTargetPos] = useState<Position | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});

  const updatePosition = useCallback(() => {
    if (!step) return;

    const el = document.querySelector(`[data-tour="${step.target}"]`);
    if (!el) {
      // Target not found, skip to next step
      nextStep();
      return;
    }

    const rect = el.getBoundingClientRect();
    const padding = 6;
    const pos = {
      top: rect.top - padding,
      left: rect.left - padding,
      width: rect.width + padding * 2,
      height: rect.height + padding * 2,
    };
    setTargetPos(pos);

    // Calculate tooltip position
    const tooltipWidth = 320;
    const tooltipGap = 12;
    const style: React.CSSProperties = {
      position: "fixed",
      width: tooltipWidth,
      zIndex: 10002,
    };

    switch (step.placement) {
      case "right":
        style.top = pos.top;
        style.left = pos.left + pos.width + tooltipGap;
        // If tooltip goes off-screen right, place it below instead
        if (style.left as number + tooltipWidth > window.innerWidth - 20) {
          style.left = Math.max(20, pos.left);
          style.top = pos.top + pos.height + tooltipGap;
        }
        break;
      case "bottom":
        style.top = pos.top + pos.height + tooltipGap;
        style.left = Math.max(20, pos.left);
        if (style.left as number + tooltipWidth > window.innerWidth - 20) {
          style.left = window.innerWidth - tooltipWidth - 20;
        }
        break;
      case "left":
        style.top = pos.top;
        style.left = pos.left - tooltipWidth - tooltipGap;
        if ((style.left as number) < 20) {
          style.left = Math.max(20, pos.left);
          style.top = pos.top + pos.height + tooltipGap;
        }
        break;
      case "top":
        style.top = pos.top - tooltipGap;
        style.left = Math.max(20, pos.left);
        style.transform = "translateY(-100%)";
        break;
    }

    setTooltipStyle(style);
  }, [step, nextStep]);

  useEffect(() => {
    if (!isActive || !step) return;

    // Small delay to let any layout settle
    const timer = setTimeout(updatePosition, 50);

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isActive, step, currentStep, updatePosition]);

  // Handle escape key
  useEffect(() => {
    if (!isActive) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") skipTour();
      if (e.key === "ArrowRight") nextStep();
      if (e.key === "ArrowLeft") prevStep();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isActive, skipTour, nextStep, prevStep]);

  if (!isActive || !step || !targetPos) return null;

  // Build clip-path to create spotlight effect
  const clipPath = `polygon(
    0% 0%, 0% 100%,
    ${targetPos.left}px 100%,
    ${targetPos.left}px ${targetPos.top}px,
    ${targetPos.left + targetPos.width}px ${targetPos.top}px,
    ${targetPos.left + targetPos.width}px ${targetPos.top + targetPos.height}px,
    ${targetPos.left}px ${targetPos.top + targetPos.height}px,
    ${targetPos.left}px 100%,
    100% 100%, 100% 0%
  )`;

  return (
    <>
      {/* Backdrop with spotlight cutout */}
      <div
        className="fixed inset-0 z-[10000] bg-black/60 transition-all duration-200"
        style={{ clipPath }}
        onClick={skipTour}
      />

      {/* Spotlight border/glow */}
      <div
        className="fixed z-[10001] rounded-md ring-2 ring-primary ring-offset-2 ring-offset-transparent pointer-events-none transition-all duration-200"
        style={{
          top: targetPos.top,
          left: targetPos.left,
          width: targetPos.width,
          height: targetPos.height,
        }}
      />

      {/* Tooltip */}
      <div style={tooltipStyle} className="animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
        <div className="rounded-lg border bg-card shadow-lg p-4">
          <div className="flex items-start justify-between mb-2">
            <div>
              <p className="text-xs text-muted-foreground mb-1">
                {currentStep + 1} of {totalSteps}
              </p>
              <h4 className="font-semibold text-sm">{step.title}</h4>
            </div>
            <button
              onClick={skipTour}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent -mt-1 -mr-1"
              aria-label="Close tour"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-sm text-muted-foreground mb-4">{step.content}</p>
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={skipTour}
              className="text-muted-foreground text-xs"
            >
              Skip tour
            </Button>
            <div className="flex gap-2">
              {currentStep > 0 && (
                <Button variant="outline" size="sm" onClick={prevStep}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              )}
              <Button size="sm" onClick={nextStep}>
                {currentStep === totalSteps - 1 ? (
                  "Finish"
                ) : (
                  <>
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
