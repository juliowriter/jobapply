const PERIOD_LABEL: Record<string, string> = { hourly: "/hour", daily: "/day", weekly: "/week", monthly: "/month" };

/** "$120k - $150k", "$45 - $60/hour", "EUR 70k+" */
export function formatSalary(
  min: number | null, max: number | null, currency?: string | null, period?: string | null,
): string {
  if (!min && !max) return "";
  const symbol = !currency || currency === "USD" ? "$" : `${currency} `;
  const money = (n: number) => symbol + (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace(".0k", "k") : n);
  const range = min && max && min !== max ? `${money(min)} - ${money(max)}` : max && !min ? `Up to ${money(max)}` : `${money(min!)}${max ? "" : "+"}`;
  return range + (PERIOD_LABEL[period || ""] || "");
}
