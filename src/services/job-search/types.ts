export interface JobSearchResult {
  source: string;
  sourceId: string;
  sourceUrl: string;
  title: string;
  company: string;
  companyLogoUrl?: string;
  location?: string;
  workType: "remote" | "hybrid" | "onsite" | "unknown";
  employmentType: "full_time" | "part_time" | "contract" | "freelance" | "internship" | "unknown";
  description?: string;
  descriptionHtml?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryPeriod?: "hourly" | "daily" | "weekly" | "monthly" | "yearly";
  requiredSkills?: string[];
  seniorityLevel?: string;
  postedAt?: Date;
  rawData?: Record<string, unknown>;
}

export interface SearchParams {
  jobTitles: string[];
  locations: string[];
  workTypes: string[];
  keywords: string[];
  excludedKeywords: string[];
  excludeClearanceJobs?: boolean;
  minSalary?: number | null;
  salaryCurrency?: string;
  lastSearchedAt?: Date;
}
