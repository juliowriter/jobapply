"use client";

import { useState, useEffect, useCallback } from "react";
import { X, User, Search, Play, List, XCircle, ClipboardList, FileText, Gift, CreditCard, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { CreateProfileTab } from "./tabs/create-profile";
import { ConfigureSearchTab } from "./tabs/configure-search";
import { RunSearchTab } from "./tabs/run-search";
import { CheckListingsTab } from "./tabs/check-listings";
import { DiscardListingsTab } from "./tabs/discard-listings";
import { TrackApplicationsTab } from "./tabs/track-applications";
import { AccessDocumentsTab } from "./tabs/access-documents";
import { GetFreeCreditsTab } from "./tabs/get-free-credits";
import { BuyCreditsTab } from "./tabs/buy-credits";
import { ChangePasswordTab } from "./tabs/change-password";

const tabs = [
  { id: 0, title: "Create Your Profile", icon: User, component: CreateProfileTab },
  { id: 1, title: "Configure Your Search", icon: Search, component: ConfigureSearchTab },
  { id: 2, title: "Run a Search", icon: Play, component: RunSearchTab },
  { id: 3, title: "Check Job Listings", icon: List, component: CheckListingsTab },
  { id: 4, title: "Discard Job Listings", icon: XCircle, component: DiscardListingsTab },
  { id: 5, title: "Track Applications", icon: ClipboardList, component: TrackApplicationsTab },
  { id: 6, title: "Access Documents", icon: FileText, component: AccessDocumentsTab },
  { id: 7, title: "Get Free Credits", icon: Gift, component: GetFreeCreditsTab },
  { id: 8, title: "Buy Credits", icon: CreditCard, component: BuyCreditsTab },
  { id: 9, title: "Change Password", icon: KeyRound, component: ChangePasswordTab },
];

export function TutorialModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  const open = useCallback((tab?: number) => {
    setActiveTab(tab ?? 0);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Listen for custom event to open tutorial
  useEffect(() => {
    function handleOpen(e: Event) {
      const detail = (e as CustomEvent).detail;
      open(detail?.tab);
    }
    window.addEventListener("open-tutorial", handleOpen);
    return () => window.removeEventListener("open-tutorial", handleOpen);
  }, [open]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [isOpen, close]);

  // Lock body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const ActiveComponent = tabs[activeTab].component;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={close} />

      {/* Modal content */}
      <div className="relative z-10 flex w-full max-w-5xl mx-4 max-h-[90vh] rounded-xl bg-white shadow-2xl overflow-hidden">
        {/* Close button */}
        <button
          onClick={close}
          className="absolute top-3 right-3 z-20 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          aria-label="Close tutorial"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Desktop: Vertical tab sidebar */}
        <div className="hidden md:flex flex-col w-[220px] shrink-0 border-r bg-slate-50/80 py-4 overflow-y-auto">
          <h2 className="px-4 pb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            How to Use
          </h2>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium transition-colors w-full",
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <tab.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{tab.title}</span>
            </button>
          ))}
        </div>

        {/* Mobile: Horizontal numbered tabs */}
        <div className="flex flex-col flex-1 min-w-0">
          <div className="md:hidden flex items-center gap-1.5 px-4 pt-4 pb-2 overflow-x-auto shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "shrink-0 w-8 h-8 rounded-full text-xs font-bold transition-colors",
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-slate-100 text-muted-foreground hover:bg-accent"
                )}
                title={tab.title}
              >
                {tab.id + 1}
              </button>
            ))}
          </div>

          {/* Content area */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 pr-10 md:pr-12">
            <ActiveComponent />
          </div>
        </div>
      </div>
    </div>
  );
}
