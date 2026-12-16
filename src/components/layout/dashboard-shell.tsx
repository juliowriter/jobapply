"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Sidebar } from "./sidebar";
import { TourProvider } from "@/components/tour/tour-provider";
import { TourOverlay } from "@/components/tour/tour-overlay";
import { Gift, X, ShieldAlert, Eye } from "lucide-react";
import { TutorialModal } from "@/components/tutorial/tutorial-modal";

function ImpersonationBanner() {
  const [impersonating, setImpersonating] = useState<{ userId: number; userName: string } | null>(null);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    const match = document.cookie
      .split("; ")
      .find((c) => c.startsWith("jobapply_impersonating="));
    if (match) {
      const value = decodeURIComponent(match.split("=")[1]);
      const colonIdx = value.indexOf(":");
      if (colonIdx > 0) {
        const userId = parseInt(value.substring(0, colonIdx));
        const userName = value.substring(colonIdx + 1);
        if (!isNaN(userId) && userName) {
          setImpersonating({ userId, userName });
        }
      }
    }
  }, []);

  async function stopImpersonating() {
    setStopping(true);
    try {
      const res = await fetch("/api/admin/stop-impersonate", { method: "POST" });
      if (res.ok) {
        window.location.href = "/dashboard/admin/users";
      } else {
        const data = await res.json();
        alert(data.error || "Failed to stop impersonation");
        if (res.status === 401) {
          window.location.href = "/login";
        }
      }
    } catch {
      alert("Network error");
    } finally {
      setStopping(false);
    }
  }

  if (!impersonating) return null;

  return (
    <div className="bg-orange-500 text-white px-4 py-2 flex items-center justify-between gap-2 text-sm sticky top-0 z-[60]">
      <div className="flex items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" />
        <span>
          Viewing as <strong>{impersonating.userName}</strong> (ID: {impersonating.userId})
        </span>
      </div>
      <button
        onClick={stopImpersonating}
        disabled={stopping}
        className="shrink-0 rounded px-3 py-1 text-xs font-semibold bg-white text-orange-600 hover:bg-orange-50 disabled:opacity-50"
      >
        {stopping ? "Returning..." : "Stop Impersonating"}
      </button>
    </div>
  );
}

function BlockedBanner() {
  const [blocked, setBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.blockedAt && !data?.isAdmin) {
          setBlocked(true);
          setBlockReason(data.blockReason || null);
        }
      })
      .catch(() => {});
  }, []);

  if (!blocked) return null;

  return (
    <div className="bg-red-50 border-b border-red-200 px-4 py-3 flex items-center gap-2 text-sm text-red-800">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <span>
        <strong>Your account has been blocked</strong>
        {blockReason ? `: ${blockReason}` : ""}. Contact{" "}
        <a href="mailto:support@tayon.ai" className="underline">
          support@tayon.ai
        </a>{" "}
        for assistance.
      </span>
    </div>
  );
}

function ReferralBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem("referral-banner-dismissed");
    if (dismissed) return;

    // Don't show for admin users
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && !data.isAdmin) setVisible(true);
      })
      .catch(() => {});
  }, []);

  function dismiss() {
    setVisible(false);
    localStorage.setItem("referral-banner-dismissed", "1");
  }

  if (!visible) return null;

  return (
    <div className="bg-primary/5 border-b border-primary/10 px-4 py-2 flex items-center justify-between gap-2 text-sm">
      <Link
        href="/dashboard/referrals"
        className="flex items-center gap-2 text-primary hover:underline min-w-0"
      >
        <Gift className="h-4 w-4 shrink-0" />
        <span className="truncate">
          Invite friends to JobApply — you <strong>both</strong> get 50 free credits!
        </span>
      </Link>
      <button
        onClick={dismiss}
        className="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent"
        aria-label="Dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <TourProvider>
      <Sidebar />
      <main className="min-h-screen md:ml-64">
        <ImpersonationBanner />
        <BlockedBanner />
        <ReferralBanner />
        <div className="p-4 pt-4 md:p-8">{children}</div>
      </main>
      <TourOverlay />
      <TutorialModal />
    </TourProvider>
  );
}
