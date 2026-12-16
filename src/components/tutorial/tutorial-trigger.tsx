"use client";

import { HelpCircle } from "lucide-react";

export function TutorialTrigger({ className }: { className?: string }) {
  function openTutorial() {
    window.dispatchEvent(new CustomEvent("open-tutorial"));
  }

  return (
    <button
      onClick={openTutorial}
      className={className}
    >
      <HelpCircle className="h-4 w-4" />
      <span>How to Use</span>
    </button>
  );
}
