"use client";

import { createContext, useContext, useState, useCallback, useEffect } from "react";

export interface TourStep {
  target: string;
  title: string;
  content: string;
  placement: "top" | "bottom" | "left" | "right";
}

interface TourContextValue {
  isActive: boolean;
  currentStep: number;
  totalSteps: number;
  step: TourStep | null;
  startTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
}

const TourContext = createContext<TourContextValue>({
  isActive: false,
  currentStep: 0,
  totalSteps: 0,
  step: null,
  startTour: () => {},
  nextStep: () => {},
  prevStep: () => {},
  skipTour: () => {},
});

export function useTour() {
  return useContext(TourContext);
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "sidebar-nav",
    title: "Your Navigation",
    content: "Use the sidebar to navigate between all features of JobApply. Everything you need is just a click away.",
    placement: "right",
  },
  {
    target: "dashboard-stats",
    title: "Dashboard Overview",
    content: "Your dashboard shows key metrics at a glance: job listings found, active applications, and high-match opportunities.",
    placement: "bottom",
  },
  {
    target: "nav-search-configs",
    title: "Search Configs",
    content: "Create search configurations to find jobs matching your criteria. Click 'Run Search' to discover new opportunities.",
    placement: "right",
  },
  {
    target: "nav-jobs",
    title: "Job Listings",
    content: "All discovered jobs appear here, scored and filtered by AI. Higher scores mean better matches for your profile.",
    placement: "right",
  },
  {
    target: "nav-profile",
    title: "Your Profile",
    content: "Keep your profile updated - it drives job matching accuracy and powers AI-generated resumes and cover letters.",
    placement: "right",
  },
  {
    target: "nav-documents",
    title: "Documents",
    content: "AI-generated resumes and cover letters tailored to each job appear here. Download them as PDFs.",
    placement: "right",
  },
  {
    target: "nav-credits",
    title: "Credits",
    content: "Actions like searches, resume imports, and document generation cost credits. You started with 25 free credits!",
    placement: "right",
  },
];

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [isActive, setIsActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [checkedStatus, setCheckedStatus] = useState(false);

  // Auto-start tour for users who completed onboarding but not tour
  useEffect(() => {
    if (checkedStatus) return;
    setCheckedStatus(true);

    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.onboardingCompleted && !data.tourCompleted) {
          // Delay to let the page render first
          setTimeout(() => {
            setIsActive(true);
            setCurrentStep(0);
            // On mobile, open the sidebar so tour targets are visible
            const sidebar = document.querySelector("aside");
            if (sidebar && window.innerWidth < 768) {
              // Trigger sidebar open via hamburger click
              const menuBtn = document.querySelector('[aria-label="Open menu"]') as HTMLButtonElement;
              if (menuBtn) menuBtn.click();
            }
          }, 800);
        }
      })
      .catch(() => {});
  }, [checkedStatus]);

  const completeTour = useCallback(async () => {
    setIsActive(false);
    setCurrentStep(0);
    try {
      await fetch("/api/profile/onboarding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourCompleted: true }),
      });
    } catch {
      // Non-critical
    }
  }, []);

  const nextStep = useCallback(() => {
    if (currentStep >= TOUR_STEPS.length - 1) {
      completeTour();
    } else {
      setCurrentStep((s) => s + 1);
    }
  }, [currentStep, completeTour]);

  const prevStep = useCallback(() => {
    setCurrentStep((s) => Math.max(0, s - 1));
  }, []);

  const startTour = useCallback(() => {
    setIsActive(true);
    setCurrentStep(0);
  }, []);

  const skipTour = useCallback(() => {
    completeTour();
  }, [completeTour]);

  return (
    <TourContext.Provider
      value={{
        isActive,
        currentStep,
        totalSteps: TOUR_STEPS.length,
        step: isActive ? TOUR_STEPS[currentStep] || null : null,
        startTour,
        nextStep,
        prevStep,
        skipTour,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}
