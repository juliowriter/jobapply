"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { ProfileStep } from "@/components/onboarding/profile-step";
import { SearchStep } from "@/components/onboarding/search-step";
import { CompleteStep } from "@/components/onboarding/complete-step";
import { ReferralStep } from "@/components/onboarding/referral-step";
import { User, Search, PartyPopper, Gift, Briefcase, Loader2 } from "lucide-react";

const STEPS = [
  { label: "Profile", icon: User },
  { label: "Search", icon: Search },
  { label: "Ready!", icon: PartyPopper },
  { label: "Invite", icon: Gift },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [profileDone, setProfileDone] = useState(false);
  const [searchDone, setSearchDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<{
    currentTitle?: string;
    location?: string;
    preferredWorkType?: string;
  }>({});

  // Check if onboarding already completed
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.onboardingCompleted) {
          router.replace("/dashboard");
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto">
      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <div className="border-b bg-card">
          <div className="max-w-2xl mx-auto px-4 py-4">
            <div className="flex items-center justify-center gap-2 mb-6">
              <Briefcase className="h-6 w-6 text-primary" />
              <span className="text-lg font-bold">JobApply</span>
              <span className="text-[10px] text-muted-foreground">by Tayon.ai</span>
            </div>
            <WizardStepper steps={STEPS} currentStep={step} />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex items-start justify-center px-4 py-8 md:py-12">
          <div className="w-full max-w-2xl">
            {step === 0 && (
              <ProfileStep
                onComplete={(profile) => {
                  setProfileDone(true);
                  setUserProfile(profile);
                  setStep(1);
                }}
                onSkip={() => setStep(1)}
              />
            )}
            {step === 1 && (
              <SearchStep
                onComplete={() => {
                  setSearchDone(true);
                  setStep(2);
                }}
                onSkip={() => setStep(2)}
                userProfile={userProfile}
              />
            )}
            {step === 2 && (
              <CompleteStep profileDone={profileDone} searchDone={searchDone} onContinue={() => setStep(3)} />
            )}
            {step === 3 && (
              <ReferralStep />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
