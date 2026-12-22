"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Coins, FileText, Mail, Search, Loader2 } from "lucide-react";

interface Plan {
  id: number;
  name: string;
  credits: number;
  priceCents: number;
}

interface Transaction {
  id: number;
  amount: number;
  type: string;
  description: string;
  balanceAfter: number;
  createdAt: string;
}

interface CreditRate {
  rateKey: string;
  credits: number;
  label: string;
}

interface SearchTier {
  minJobs: number;
  maxJobs: number | null;
  credits: number;
}

export default function CreditsPage() {
  const searchParams = useSearchParams();
  const [balance, setBalance] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [buying, setBuying] = useState<number | null>(null);
  const [buyError, setBuyError] = useState(false);
  const [rates, setRates] = useState<CreditRate[]>([]);
  const [tiers, setTiers] = useState<SearchTier[]>([]);

  const success = searchParams.get("success");
  const canceled = searchParams.get("canceled");

  useEffect(() => {
    fetchCredits();
    fetchRates();
    if (!success) return;
    // Credits arrive through Stripe's webhook, usually just after the redirect
    const timers = [3000, 8000, 20000].map((ms) => setTimeout(() => {
      fetchCredits();
      window.dispatchEvent(new Event("credits-updated"));
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [success]);

  async function fetchCredits() {
    const res = await fetch("/api/credits");
    if (res.ok) {
      const data = await res.json();
      setBalance(data.balance);
      setPlans(data.plans);
      setTransactions(data.transactions);
    }
  }

  async function fetchRates() {
    const res = await fetch("/api/credit-rates");
    if (res.ok) {
      const data = await res.json();
      setRates(data.rates);
      setTiers(data.tiers);
    }
  }

  function getRateCredits(key: string): string {
    const rate = rates.find((r) => r.rateKey === key);
    return rate ? String(rate.credits) : "...";
  }

  function getSearchRange(): string {
    if (tiers.length === 0) return "0–5";
    const min = Math.min(...tiers.map((t) => t.credits));
    const max = Math.max(...tiers.map((t) => t.credits));
    return `${min}–${max}`;
  }

  async function handleBuy(planId: number) {
    setBuying(planId);
    setBuyError(false);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      if (res.ok) {
        const { url } = await res.json();
        window.location.href = url;
      } else {
        setBuyError(true);
      }
    } catch {
      setBuyError(true);
    }
    setBuying(null);
  }

  function formatPrice(cents: number) {
    return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
  }

  function typeBadgeVariant(type: string) {
    switch (type) {
      case "purchase": return "success" as const;
      case "signup_bonus": return "success" as const;
      case "referral_bonus": return "success" as const;
      case "refund": return "secondary" as const;
      case "admin_adjustment": return "outline" as const;
      default: return "destructive" as const;
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Credits</h1>

      {success && (
        <div className="p-4 rounded-md bg-green-50 border border-green-200 text-green-800 text-sm">
          Payment successful! Your credits will appear here within a few seconds.
        </div>
      )}
      {buyError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
          Could not open the payment page. Please try again.
        </div>
      )}
      {canceled && (
        <div className="p-4 rounded-md bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm">
          Payment was canceled. No credits were charged.
        </div>
      )}

      {/* Balance */}
      <Card>
        <CardContent className="p-6 flex items-center gap-4">
          <div className="p-3 rounded-full bg-primary/10">
            <Coins className="h-8 w-8 text-primary" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Available Credits</p>
            <p className="text-3xl font-bold">{balance}</p>
          </div>
        </CardContent>
      </Card>

      {/* Credit Costs Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Credit Costs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
              <FileText className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Resume</p>
                <p className="text-xs text-muted-foreground">{getRateCredits("resume")} credits</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
              <Mail className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Cover Letter</p>
                <p className="text-xs text-muted-foreground">{getRateCredits("cover_letter")} credits</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
              <Search className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Job Search</p>
                <p className="text-xs text-muted-foreground">{getSearchRange()} credits</p>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Search costs vary based on the number of new jobs that match your profile. Jobs you already have, and jobs the AI filters out, are never charged.
            Credit rates may be adjusted periodically. Current rates apply at the time of each action.
          </p>
        </CardContent>
      </Card>

      {/* Buy Credits */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Buy Credits</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <Card key={plan.id} className="border-2 hover:border-primary transition-colors">
                <CardContent className="p-4 text-center space-y-3">
                  <p className="font-semibold text-sm">{plan.name}</p>
                  <p className="text-3xl font-bold">{plan.credits}</p>
                  <p className="text-xs text-muted-foreground">credits</p>
                  <Button
                    className="w-full"
                    onClick={() => handleBuy(plan.id)}
                    disabled={buying !== null}
                  >
                    {buying === plan.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      formatPrice(plan.priceCents)
                    )}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No transactions yet.</p>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-md bg-muted/30 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge variant={typeBadgeVariant(tx.type)}>
                      {tx.type.replace(/_/g, " ")}
                    </Badge>
                    <span className="truncate">{tx.description}</span>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 ml-2">
                    <span className={tx.amount > 0 ? "text-green-600 font-medium" : "text-red-500 font-medium"}>
                      {tx.amount > 0 ? "+" : ""}{tx.amount}
                    </span>
                    <span className="text-muted-foreground text-xs w-16 text-right">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
