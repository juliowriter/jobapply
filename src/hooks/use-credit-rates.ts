"use client";

import { useEffect, useState } from "react";

interface Rate {
  rateKey: string;
  credits: number;
  label: string;
}

interface Tier {
  minJobs: number;
  maxJobs: number | null;
  credits: number;
}

export function useCreditRates() {
  const [rates, setRates] = useState<Rate[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/credit-rates")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setRates(data.rates || []);
          setTiers(data.tiers || []);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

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

  return { rates, tiers, getRateCredits, getSearchRange, loaded };
}
