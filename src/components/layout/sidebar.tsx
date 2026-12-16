"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Briefcase,
  ClipboardList,
  User,
  Search,
  FileText,
  KeyRound,
  LogOut,
  Menu,
  X,
  Coins,
  CreditCard,
  Users,
  Settings,
  Gift,
  HelpCircle,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/jobs", label: "Job Listings", icon: Briefcase },
  { href: "/dashboard/applications", label: "Applications", icon: ClipboardList },
  { href: "/dashboard/search-configs", label: "Search Configs", icon: Search },
  { href: "/dashboard/profile", label: "Profile", icon: User },
  { href: "/dashboard/documents", label: "Documents", icon: FileText },
  { href: "/dashboard/credits", label: "Credits", icon: Coins },
  { href: "/dashboard/referrals", label: "Refer & Earn", icon: Gift },
];

const adminOnlyNavItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/admin/users", label: "Users", icon: Users },
  { href: "/dashboard/admin/plans", label: "Credit Plans", icon: CreditCard },
  { href: "/dashboard/admin/rates", label: "Credit Rates", icon: Coins },
  { href: "/dashboard/credentials", label: "Credentials", icon: KeyRound },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [credits, setCredits] = useState<number | null>(null);

  const refreshCredits = useCallback(() => {
    fetch("/api/auth/me")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
          if (data.isAdmin) setIsAdmin(true);
          setCredits(data.credits ?? 0);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshCredits();
  }, [pathname, refreshCredits]);

  useEffect(() => {
    window.addEventListener("credits-updated", refreshCredits);
    return () => window.removeEventListener("credits-updated", refreshCredits);
  }, [refreshCredits]);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close on escape key
  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const currentNavItems = isAdmin ? adminOnlyNavItems : navItems;

  return (
    <>
      {/* Mobile header bar */}
      <div className="sticky top-0 z-50 flex h-14 items-center border-b bg-card px-4 md:hidden">
        <button
          onClick={() => setOpen(true)}
          className="rounded-md p-2 text-muted-foreground hover:bg-accent"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/dashboard" className="ml-3 flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-primary" />
          <span className="font-bold">JobApply</span>
          <span className="text-[9px] text-muted-foreground">by Tayon.ai</span>
        </Link>
      </div>

      {/* Overlay (mobile) */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r bg-card transition-transform duration-200",
          // Mobile: slide in/out
          open ? "translate-x-0" : "-translate-x-full",
          // Desktop: always visible
          "md:translate-x-0"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b px-4 md:h-16 md:px-6">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            <span className="text-lg font-bold">JobApply</span>
            <span className="text-[10px] text-muted-foreground">by Tayon.ai</span>
          </Link>
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent md:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav data-tour="sidebar-nav" className="flex-1 space-y-1 p-4">
          {currentNavItems.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const tourId =
              item.href === "/dashboard/jobs" ? "nav-jobs"
              : item.href === "/dashboard/search-configs" ? "nav-search-configs"
              : item.href === "/dashboard/profile" ? "nav-profile"
              : item.href === "/dashboard/documents" ? "nav-documents"
              : item.href === "/dashboard/credits" ? "nav-credits"
              : item.href === "/dashboard/referrals" ? "nav-referrals"
              : undefined;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tour={tourId}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
                {!isAdmin && item.href === "/dashboard/credits" && credits !== null && (
                  <span className={cn(
                    "ml-auto rounded-full px-2 py-0.5 text-xs font-semibold",
                    active
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-primary/10 text-primary"
                  )}>
                    {credits}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-4 space-y-1">
          {!isAdmin && (
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("open-tutorial"))}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <HelpCircle className="h-4 w-4" />
              How to Use
            </button>
          )}
          <Link
            href="/dashboard/account"
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              pathname === "/dashboard/account"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Settings className="h-4 w-4" />
            Account
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
        <div className="px-4 pb-3 text-[10px] text-muted-foreground text-center leading-tight">
          Powered by Tayon.ai — Tayon INC<br />All rights reserved
        </div>
      </aside>
    </>
  );
}
