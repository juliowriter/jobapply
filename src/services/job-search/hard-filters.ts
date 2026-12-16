/**
 * Layer 1: Hard rule filters applied pre-insertion.
 * Rejects jobs that are clearly irrelevant before they enter the database.
 */

const CLEARANCE_KEYWORDS = [
  "security clearance",
  "us citizenship required",
  "u.s. citizenship required",
  "must be a us citizen",
  "must be a u.s. citizen",
  "us citizen only",
  "u.s. citizen only",
  "ts/sci",
  "top secret",
  "clearance required",
  "active clearance",
  "public trust",
  "secret clearance",
  "dod clearance",
  "government clearance",
  "requires us citizenship",
  "requires u.s. citizenship",
  "citizenship is required",
  "must have active clearance",
  "polygraph",
];

export function shouldRejectJob(
  title: string,
  description: string,
  jobTitles?: string[],
  excludeClearanceJobs?: boolean
): { reject: boolean; reason: string } {
  // Reject jobs with no or very short descriptions
  if (!description || description.trim().length < 50) {
    return { reject: true, reason: "No job description" };
  }

  const descLower = description.toLowerCase();

  // Clearance/Citizenship filter (configurable per search config)
  if (excludeClearanceJobs) {
    for (const keyword of CLEARANCE_KEYWORDS) {
      if (descLower.includes(keyword)) {
        return { reject: true, reason: `Requires clearance/citizenship: "${keyword}"` };
      }
    }
  }

  return { reject: false, reason: "" };
}
