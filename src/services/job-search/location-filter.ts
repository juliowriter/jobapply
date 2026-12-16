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

/**
 * Check if a job location string matches a user's preferred location.
 * e.g., "Orlando, Florida US" matches "Orlando, FL"
 */
function locationMatches(jobLoc: string, userLoc: string): boolean {
  // Parse user location: "Orlando, FL" → city="orlando", state="fl"
  const parts = userLoc.split(",").map((p) => p.trim());
  const city = parts[0];
  const stateRaw = parts[1] || "";

  // City match
  if (city && jobLoc.includes(city)) return true;

  // State abbreviation match: "FL" → check for "fl" or "florida"
  if (stateRaw) {
    const stateUpper = stateRaw.toUpperCase().replace(/[^A-Z]/g, "");
    if (STATE_ABBREVS[stateUpper]) {
      const stateFull = STATE_ABBREVS[stateUpper];
      if (jobLoc.includes(stateFull) || jobLoc.includes(stateUpper.toLowerCase())) return true;
    }
    // Direct match (e.g., user typed "Florida")
    if (jobLoc.includes(stateRaw)) return true;
  }

  return false;
}
