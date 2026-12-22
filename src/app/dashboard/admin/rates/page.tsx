"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Save } from "lucide-react";

interface CreditRate {
  id: number;
  rateKey: string;
  credits: number;
  label: string;
  description: string | null;
  sortOrder: number;
}

interface SearchTier {
  id: number;
  minJobs: number;
  maxJobs: number | null;
  credits: number;
  sortOrder: number;
}

export default function CreditRatesPage() {
  const [rates, setRates] = useState<CreditRate[]>([]);
  const [tiers, setTiers] = useState<SearchTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRates, setSavingRates] = useState(false);
  const [savingTiers, setSavingTiers] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const res = await fetch("/api/admin/credit-rates");
    if (res.ok) {
      const data = await res.json();
      setRates(data.rates);
      setTiers(data.tiers);
    }
    setLoading(false);
  }

  function updateRate(id: number, credits: number) {
    setRates((prev) => prev.map((r) => (r.id === id ? { ...r, credits } : r)));
  }

  function updateTier(id: number, field: string, value: number | null) {
    setTiers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  }

  async function saveRates() {
    setSavingRates(true);
    setMessage("");
    const res = await fetch("/api/admin/credit-rates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rates: rates.map((r) => ({ id: r.id, credits: r.credits })) }),
    });
    if (res.ok) {
      setMessage("Service rates saved successfully.");
    } else {
      setMessage("Failed to save rates.");
    }
    setSavingRates(false);
    setTimeout(() => setMessage(""), 3000);
  }

  async function saveTiers() {
    setSavingTiers(true);
    setMessage("");
    const res = await fetch("/api/admin/credit-rates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tiers: tiers.map((t) => ({
          id: t.id,
          minJobs: t.minJobs,
          maxJobs: t.maxJobs,
          credits: t.credits,
        })),
      }),
    });
    if (res.ok) {
      setMessage("Search tiers saved successfully.");
    } else {
      setMessage("Failed to save tiers.");
    }
    setSavingTiers(false);
    setTimeout(() => setMessage(""), 3000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Credit Rates</h1>

      {message && (
        <div className="p-3 rounded-md bg-green-50 border border-green-200 text-green-800 text-sm">
          {message}
        </div>
      )}

      {/* Service Rates */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Service Rates</CardTitle>
          <Button size="sm" onClick={saveRates} disabled={savingRates}>
            {savingRates ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save Rates
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {rates.filter((r) => r.rateKey !== "max_results_per_source").map((rate) => (
              <div
                key={rate.id}
                className="flex items-center justify-between gap-4 p-3 rounded-md bg-muted/30"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{rate.label}</p>
                  {rate.description && (
                    <p className="text-xs text-muted-foreground truncate">{rate.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={0}
                    value={rate.credits}
                    onChange={(e) => updateRate(rate.id, parseInt(e.target.value) || 0)}
                    className="w-20 rounded-md border px-2 py-1 text-sm text-center"
                  />
                  <span className="text-xs text-muted-foreground">credits</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Search Credit Tiers */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Search Credit Tiers</CardTitle>
          <Button size="sm" onClick={saveTiers} disabled={savingTiers}>
            {savingTiers ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save Tiers
          </Button>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-4">
            Search cost is determined by how many new jobs the AI approves. Define the tiers below.
          </p>
          <div className="space-y-2">
            <div className="grid grid-cols-4 gap-2 text-xs font-medium text-muted-foreground px-1">
              <span>Min Jobs</span>
              <span>Max Jobs</span>
              <span>Credits</span>
              <span></span>
            </div>
            {tiers.map((tier) => (
              <div
                key={tier.id}
                className="grid grid-cols-4 gap-2 items-center p-2 rounded-md bg-muted/30"
              >
                <input
                  type="number"
                  min={0}
                  value={tier.minJobs}
                  onChange={(e) => updateTier(tier.id, "minJobs", parseInt(e.target.value) || 0)}
                  className="rounded-md border px-2 py-1 text-sm text-center"
                />
                <input
                  type="number"
                  min={0}
                  value={tier.maxJobs ?? ""}
                  placeholder="∞"
                  onChange={(e) =>
                    updateTier(tier.id, "maxJobs", e.target.value ? parseInt(e.target.value) : null)
                  }
                  className="rounded-md border px-2 py-1 text-sm text-center"
                />
                <input
                  type="number"
                  min={0}
                  value={tier.credits}
                  onChange={(e) => updateTier(tier.id, "credits", parseInt(e.target.value) || 0)}
                  className="rounded-md border px-2 py-1 text-sm text-center"
                />
                <span className="text-xs text-muted-foreground">
                  {tier.minJobs}–{tier.maxJobs ?? "∞"} jobs → {tier.credits} cr
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      {/* Search Limits */}
      {(() => {
        const maxRate = rates.find((r) => r.rateKey === "max_results_per_source");
        if (!maxRate) return null;
        return (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Search Limits</CardTitle>
              <Button size="sm" onClick={saveRates} disabled={savingRates}>
                {savingRates ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                Save
              </Button>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4 p-3 rounded-md bg-muted/30">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{maxRate.label}</p>
                  {maxRate.description && (
                    <p className="text-xs text-muted-foreground">{maxRate.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={1}
                    value={maxRate.credits}
                    onChange={(e) => updateRate(maxRate.id, parseInt(e.target.value) || 0)}
                    className="w-20 rounded-md border px-2 py-1 text-sm text-center"
                  />
                  <span className="text-xs text-muted-foreground">listings</span>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })()}
    </div>
  );
}
