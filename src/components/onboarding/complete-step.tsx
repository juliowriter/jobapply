"use client";

import { Button } from "@/components/ui/button";
import { Rocket, PartyPopper, ArrowRight } from "lucide-react";

interface CompleteStepProps {
  profileDone: boolean;
  searchDone: boolean;
  onContinue: () => void;
}

export function CompleteStep({ profileDone, searchDone, onContinue }: CompleteStepProps) {
  return (
    <div className="space-y-8 text-center">
      <div>
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <PartyPopper className="h-10 w-10 text-primary" />
        </div>
        <h3 className="text-2xl font-semibold">You&apos;re All Set!</h3>
        <p className="text-muted-foreground mt-2 max-w-md mx-auto">
          {profileDone && searchDone
            ? "Your profile is set up and your first search is ready to go."
            : profileDone
              ? "Your profile is set up. You can create search configs from the dashboard."
              : searchDone
                ? "Your search config is ready. Complete your profile anytime to improve job matching."
                : "You can set up your profile and create searches from the dashboard anytime."}
        </p>
      </div>

      <div className="space-y-4 max-w-sm mx-auto">
        <div className="p-4 rounded-lg bg-muted/50 text-sm space-y-2">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-primary" />
            <span className="font-medium">What&apos;s next?</span>
          </div>
          <ul className="text-muted-foreground space-y-1 text-left ml-6">
            {searchDone && <li>Run your first search to discover jobs</li>}
            {!profileDone && <li>Complete your profile for better matching</li>}
            <li>Browse and filter discovered jobs</li>
            <li>Generate AI-tailored resumes and cover letters</li>
          </ul>
        </div>

        <Button
          onClick={onContinue}
          size="lg"
          className="w-full"
        >
          Continue
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}
