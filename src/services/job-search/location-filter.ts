const US_PATTERNS = [
  /\busa\b/i,
  /\bu\.?s\.?a?\.?\b/i,
  /\bunited states\b/i,
  /\bnorth america\b/i,
  /\bworldwide\b/i,
  /\banywhere\b/i,
  /\bglobal\b/i,
];

const NON_US_PATTERNS = [
  /\beurope\b/i,
  /\beu only\b/i,
  /\buk\b/i,
  /\bunited kingdom\b/i,
  /\blatam\b/i,
  /\blatin america\b/i,
  /\basia\b/i,
  /\bafrica\b/i,
  /\bindia\b/i,
  /\bgermany\b/i,
  /\bfrance\b/i,
  /\bspain\b/i,
  /\bcanada only\b/i,
  /\baustralia\b/i,
  /\bnew zealand\b/i,
  /\bjapan\b/i,
  /\bsingapore\b/i,
  /\bbrazil\b/i,
  /\bmexico only\b/i,
  /\bemea\b/i,
  /\bapac\b/i,
];

/**
 * Returns true if a job's location/region string indicates
 * the position is available to US-based candidates.
 */
export function isUSApplicable(location: string | null | undefined): boolean {
  if (!location || !location.trim()) return true;

  const loc = location.trim();

  // Explicit US match
  if (US_PATTERNS.some((p) => p.test(loc))) return true;

  // Explicit non-US match
  if (NON_US_PATTERNS.some((p) => p.test(loc))) return false;

  // Unrecognized — keep it (could be a city name, "Remote", etc.)
  return true;
}

// US state abbreviations → full names for matching
const STATE_ABBREVS: Record<string, string> = {
  AL: "alabama", AK: "alaska", AZ: "arizona", AR: "arkansas", CA: "california",
  CO: "colorado", CT: "connecticut", DE: "delaware", FL: "florida", GA: "georgia",
  HI: "hawaii", ID: "idaho", IL: "illinois", IN: "indiana", IA: "iowa",
  KS: "kansas", KY: "kentucky", LA: "louisiana", ME: "maine", MD: "maryland",
  MA: "massachusetts", MI: "michigan", MN: "minnesota", MS: "mississippi", MO: "missouri",
  MT: "montana", NE: "nebraska", NV: "nevada", NH: "new hampshire", NJ: "new jersey",
  NM: "new mexico", NY: "new york", NC: "north carolina", ND: "north dakota", OH: "ohio",
  OK: "oklahoma", OR: "oregon", PA: "pennsylvania", RI: "rhode island", SC: "south carolina",
  SD: "south dakota", TN: "tennessee", TX: "texas", UT: "utah", VT: "vermont",
  VA: "virginia", WA: "washington", WV: "west virginia", WI: "wisconsin", WY: "wyoming",
  DC: "district of columbia",
};

/**
 * Checks if a job matches the user's search config location and workType preferences.
 * Returns true if the job should be kept, false if it should be filtered out.
 */
export function matchesSearchPreferences(
  jobLocation: string | null | undefined,
  jobWorkType: string,
  jobDescription: string | undefined,
  userLocations: string[],
  userWorkTypes: string[],
): boolean {
  // No preferences set — allow everything
  if (userLocations.length === 0 && userWorkTypes.length === 0) return true;

  const loc = (jobLocation || "").toLowerCase().trim();
  const desc = (jobDescription || "").toLowerCase();
  const isJobRemote = jobWorkType === "remote" || /\bremote\b/i.test(loc);
  const userLocationsLower = userLocations.map((l) => l.toLowerCase().trim());
  const hasRemoteLocation = userLocationsLower.includes("remote");
  const nonRemoteLocations = userLocationsLower.filter((l) => l !== "remote");

  // WorkType filter — check if job's workType is in the user's allowed list
  if (userWorkTypes.length > 0) {
    const allowedTypes = new Set(userWorkTypes.map((w) => w.toLowerCase()));
    const normalizedJobType = jobWorkType.toLowerCase();

    if (allowedTypes.has(normalizedJobType)) {
      // Job type explicitly allowed — pass workType check
    } else if (isJobRemote && allowedTypes.has("remote")) {
      // Job detected as remote via location text, user wants remote — pass
    } else if (normalizedJobType === "unknown") {
      // Unknown workType — allow if description hints at remote, or user wants non-remote types
      if (allowedTypes.has("remote") && /\bremote\b/i.test(desc)) {
        // pass — description mentions remote
      } else if (allowedTypes.has("onsite") || allowedTypes.has("hybrid")) {
        // pass — unknown could be onsite/hybrid
      } else {
        return false;
      }
    } else {
      // Job type not in allowed list
      return false;
    }
  }

  // Location filter
  if (userLocations.length > 0) {
    // Remote job + user wants remote → always allow
    if (isJobRemote && hasRemoteLocation) return true;

    // No job location info — allow (benefit of the doubt)
    if (!loc) return true;

    // Check if job location matches any of the user's non-remote locations
    if (nonRemoteLocations.length > 0) {
      for (const userLoc of nonRemoteLocations) {
        if (locationMatches(loc, userLoc)) return true;
      }
    }

    // If user ONLY wants remote and job is not remote, reject
    if (hasRemoteLocation && nonRemoteLocations.length === 0 && !isJobRemote) {
      return false;
    }

    // Job has a specific location that doesn't match any user location
    // and user specified non-remote locations — reject if job is not remote
    if (nonRemoteLocations.length > 0 && !isJobRemote) {
      return false;
    }
  }

  return true;
}

const NAME_TO_ABBREV = new Map(Object.entries(STATE_ABBREVS).map(([abbr, name]) => [name, abbr]));

function hasWords(text: string, words: string): boolean {
  const escaped = words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "u").test(text);
}

/** States named in a job location. Abbreviations count only in address position ("Austin, TX 78701 US"). */
function statesIn(loc: string): Set<string> {
  // Names contained in other names, so "west virginia" isn't also "virginia"
  const text = loc.replace(/washington,?\s+d\.?c\.?(?=$|[^\p{L}])/gu, "district of columbia");
  const states = new Set<string>();
  for (const [name, abbr] of Array.from(NAME_TO_ABBREV.entries())) {
    if (!hasWords(text, name)) continue;
    if (name === "virginia" && !hasWords(text.replace(/west virginia/g, ""), name)) continue;
    if (name === "washington" && text.includes("district of columbia")) continue;
    states.add(abbr);
  }
  const abbrevs = text.match(/(?:^|[,\s])[a-z]{2}(?=\s*(?:$|[,()]|\d{5}|usa?\b|united states))/g) || [];
  for (const raw of abbrevs) {
    const abbr = raw.replace(/[^a-z]/g, "").toUpperCase();
    if (STATE_ABBREVS[abbr]) states.add(abbr);
  }
  return states;
}

/** "Orlando, FL", "Dallas texas" or "Florida" → city and state. */
function parseUserLocation(userLoc: string): { city: string; state: string | null } {
  const text = userLoc.toLowerCase().replace(/[,.]+/g, " ").replace(/\s+(usa?|united states)$/, "").replace(/\s+/g, " ").trim();
  for (const [name, abbr] of Array.from(NAME_TO_ABBREV.entries()).sort((a, b) => b[0].length - a[0].length)) {
    if (text === name) return { city: "", state: abbr };
    if (text.endsWith(` ${name}`)) return { city: text.slice(0, -name.length).trim(), state: abbr };
  }
  const last = text.split(" ").pop() || "";
  const abbr = last.toUpperCase();
  if (last.length === 2 && STATE_ABBREVS[abbr]) return { city: text.slice(0, -2).trim(), state: abbr };
  return { city: text, state: null };
}

/**
 * Check if a job location matches a user's preferred location: the same state,
 * or the same city when either side doesn't say which state.
 * e.g., "Orlando, Florida US" matches "Orlando, FL"
 */
export function locationMatches(jobLoc: string, userLoc: string): boolean {
  const job = jobLoc.toLowerCase();
  if (/^(us|usa|united states)$/.test(userLoc.toLowerCase().replace(/\./g, "").trim())) return isUSApplicable(jobLoc);

  const { city, state } = parseUserLocation(userLoc);
  const jobStates = statesIn(job);
  if (state && jobStates.size > 0) return jobStates.has(state);
  return !!city && hasWords(job, city);
}
