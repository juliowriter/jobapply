import {
  mysqlTable,
  int,
  varchar,
  text,
  mediumtext,
  boolean,
  timestamp,
  mysqlEnum,
  date,
  decimal,
  json,
  uniqueIndex,
  index,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  name: varchar("name", { length: 100 }).notNull().default(""),
  email: varchar("email", { length: 255 }).notNull(),
  profileEmail: varchar("profile_email", { length: 255 }),
  isAdmin: boolean("is_admin").notNull().default(false),
  credits: int("credits").notNull().default(0),
  phone: varchar("phone", { length: 30 }),
  location: varchar("location", { length: 200 }),
  linkedinUrl: varchar("linkedin_url", { length: 500 }),
  githubUrl: varchar("github_url", { length: 500 }),
  portfolioUrl: varchar("portfolio_url", { length: 500 }),
  professionalSummary: text("professional_summary"),
  writingSample: text("writing_sample"),
  currentTitle: varchar("current_title", { length: 200 }),
  yearsExperience: int("years_experience"),
  willingToRelocate: boolean("willing_to_relocate").notNull().default(true),
  preferredWorkType: mysqlEnum("preferred_work_type", ["remote", "hybrid", "onsite", "any"]).notNull().default("remote"),
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  tourCompleted: boolean("tour_completed").notNull().default(false),
  referralCode: varchar("referral_code", { length: 20 }),
  referredById: int("referred_by_id"),
  agreedToTermsAt: timestamp("agreed_to_terms_at"),
  emailVerified: boolean("email_verified").notNull().default(false),
  verificationCode: varchar("verification_code", { length: 6 }),
  verificationCodeExpiresAt: timestamp("verification_code_expires_at"),
  verificationAttempts: int("verification_attempts").notNull().default(0),
  tokenVersion: int("token_version").notNull().default(0),
  freeResumeImportUsedAt: timestamp("free_resume_import_used_at"),
  normalizedEmail: varchar("normalized_email", { length: 255 }),
  blockedAt: timestamp("blocked_at"),
  blockReason: text("block_reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => ({
  // Mirror the live DB (see drizzle/0000_baseline_2026-11-16.sql)
  emailIdx: uniqueIndex("uk_users_email").on(table.email),
  referralCodeIdx: uniqueIndex("referral_code").on(table.referralCode),
  normalizedEmailIdx: index("idx_users_normalized_email").on(table.normalizedEmail),
}));

export const skills = mysqlTable("skills", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  category: mysqlEnum("category", ["language", "framework", "database", "devops", "cloud", "methodology", "tool", "soft_skill", "other"]).notNull().default("other"),
  proficiency: mysqlEnum("proficiency", ["beginner", "intermediate", "advanced", "expert"]).notNull().default("advanced"),
  yearsUsed: int("years_used"),
  isPrimary: boolean("is_primary").notNull().default(false),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdx: index("idx_skills_user").on(table.userId),
}));

export const languages = mysqlTable("languages", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  proficiency: mysqlEnum("proficiency", ["native", "fluent", "advanced", "regular", "basic"]).notNull().default("fluent"),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdx: index("idx_languages_user").on(table.userId),
}));

export const workExperience = mysqlTable("work_experience", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  company: varchar("company", { length: 200 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  location: varchar("location", { length: 200 }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  isCurrent: boolean("is_current").notNull().default(false),
  description: text("description"),
  achievements: json("achievements"),
  technologies: json("technologies"),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => ({
  userIdx: index("idx_experience_user").on(table.userId),
}));

export const education = mysqlTable("education", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  institution: varchar("institution", { length: 200 }).notNull(),
  degree: varchar("degree", { length: 200 }).notNull(),
  fieldOfStudy: varchar("field_of_study", { length: 200 }),
  startDate: date("start_date"),
  endDate: date("end_date"),
  description: text("description"),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdx: index("idx_education_user").on(table.userId),
}));

export const certifications = mysqlTable("certifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  issuingOrg: varchar("issuing_org", { length: 200 }),
  issueDate: date("issue_date"),
  expiryDate: date("expiry_date"),
  credentialUrl: varchar("credential_url", { length: 500 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdx: index("idx_certs_user").on(table.userId),
}));

export const searchConfigs = mysqlTable("search_configs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  jobTitles: json("job_titles").notNull(),
  locations: json("locations"),
  workTypes: json("work_types"),
  keywords: json("keywords"),
  excludedKeywords: json("excluded_keywords"),
  minSalary: int("min_salary"),
  maxSalary: int("max_salary"),
  salaryCurrency: varchar("salary_currency", { length: 3 }).notNull().default("USD"),
  sources: json("sources"),
  excludeClearanceJobs: boolean("exclude_clearance_jobs").notNull().default(true),
  aiInstructions: text("ai_instructions"),
  requirementLevel: mysqlEnum("requirement_level", ["strict", "balanced", "open"]).notNull().default("balanced"),
  searchFrequencyHours: int("search_frequency_hours").notNull().default(12),
  lastSearchedAt: timestamp("last_searched_at"),
  searchStatus: varchar("search_status", { length: 20 }),
  searchResult: text("search_result"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => ({
  userIdx: index("idx_search_user").on(table.userId),
}));

export const jobListings = mysqlTable("job_listings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  sourceId: varchar("source_id", { length: 500 }).notNull(),
  sourceUrl: varchar("source_url", { length: 2000 }).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  company: varchar("company", { length: 300 }).notNull(),
  companyLogoUrl: varchar("company_logo_url", { length: 1000 }),
  location: varchar("location", { length: 300 }),
  workType: mysqlEnum("work_type", ["remote", "hybrid", "onsite", "unknown"]).notNull().default("unknown"),
  employmentType: mysqlEnum("employment_type", ["full_time", "part_time", "contract", "freelance", "internship", "unknown"]).notNull().default("unknown"),
  description: mediumtext("description"),
  descriptionHtml: mediumtext("description_html"),
  salaryMin: int("salary_min"),
  salaryMax: int("salary_max"),
  salaryCurrency: varchar("salary_currency", { length: 3 }),
  salaryPeriod: mysqlEnum("salary_period", ["hourly", "daily", "weekly", "monthly", "yearly"]),
  requiredSkills: json("required_skills"),
  seniorityLevel: varchar("seniority_level", { length: 50 }),
  matchScore: decimal("match_score", { precision: 5, scale: 2 }),
  matchReasoning: text("match_reasoning"),
  requirements: json("requirements"),
  postedAt: timestamp("posted_at"),
  expiresAt: timestamp("expires_at"),
  discoveredAt: timestamp("discovered_at").notNull().defaultNow(),
  searchConfigId: int("search_config_id"),
  isHidden: boolean("is_hidden").notNull().default(false),
  dismissReason: text("dismiss_reason"),
  rawData: json("raw_data"),
}, (table) => ({
  sourceIdx: uniqueIndex("uk_user_source_listing").on(table.userId, table.source, table.sourceId),
  userIdx: index("idx_listings_user").on(table.userId),
  scoreIdx: index("idx_listings_score").on(table.matchScore),
  discoveredIdx: index("idx_listings_discovered").on(table.discoveredAt),
}));

export const applications = mysqlTable("applications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  jobListingId: int("job_listing_id").notNull(),
  status: mysqlEnum("status", [
    "interested", "resume_generated", "applied", "phone_screen",
    "technical_interview", "onsite_interview", "offer_received",
    "offer_accepted", "offer_declined", "rejected", "withdrawn", "ghosted"
  ]).notNull().default("interested"),
  appliedAt: timestamp("applied_at"),
  responseAt: timestamp("response_at"),
  notes: text("notes"),
  offeredSalary: int("offered_salary"),
  offeredSalaryCurrency: varchar("offered_salary_currency", { length: 3 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => ({
  userListingIdx: uniqueIndex("uk_user_listing").on(table.userId, table.jobListingId),
  statusIdx: index("idx_app_status").on(table.userId, table.status),
}));

export const applicationEvents = mysqlTable("application_events", {
  id: int("id").autoincrement().primaryKey(),
  applicationId: int("application_id").notNull(),
  eventType: varchar("event_type", { length: 50 }).notNull(),
  oldValue: varchar("old_value", { length: 200 }),
  newValue: varchar("new_value", { length: 200 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  appIdx: index("idx_events_app").on(table.applicationId),
}));

export const generatedDocuments = mysqlTable("generated_documents", {
  id: int("id").autoincrement().primaryKey(),
  applicationId: int("application_id").notNull(),
  docType: mysqlEnum("doc_type", ["resume", "cover_letter", "interview_prep"]).notNull(),
  contentHtml: mediumtext("content_html").notNull(),
  contentText: mediumtext("content_text"),
  matchReport: json("match_report"),
  pdfPath: varchar("pdf_path", { length: 500 }),
  promptUsed: text("prompt_used"),
  modelUsed: varchar("model_used", { length: 100 }),
  tokensUsed: int("tokens_used"),
  version: int("version").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  appIdx: index("idx_docs_app").on(table.applicationId, table.docType),
}));

/** Search results shared by all users, so repeated queries don't spend API quota */
export const sourceCache = mysqlTable("source_cache", {
  cacheKey: varchar("cache_key", { length: 64 }).primaryKey(),
  payload: mediumtext("payload").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => ({
  expiresIdx: index("idx_source_cache_expires").on(table.expiresAt),
}));

export const sourceCredentials = mysqlTable("source_credentials", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  credentialType: mysqlEnum("credential_type", ["api_key", "username_password", "cookie", "oauth_token"]).notNull(),
  credentialsEncrypted: text("credentials_encrypted").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => ({
  sourceIdx: uniqueIndex("uk_source_cred").on(table.userId, table.source),
}));

export const searchRuns = mysqlTable("search_runs", {
  id: int("id").autoincrement().primaryKey(),
  searchConfigId: int("search_config_id").notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  status: mysqlEnum("status", ["running", "completed", "failed"]).notNull().default("running"),
  jobsFound: int("jobs_found").notNull().default(0),
  jobsNew: int("jobs_new").notNull().default(0),
  errorMessage: text("error_message"),
  durationMs: int("duration_ms"),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
}, (table) => ({
  configIdx: index("idx_runs_config").on(table.searchConfigId),
}));

export const creditPlans = mysqlTable("credit_plans", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  credits: int("credits").notNull(),
  priceCents: int("price_cents").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export const creditTransactions = mysqlTable("credit_transactions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  amount: int("amount").notNull(),
  type: mysqlEnum("type", ["purchase", "usage", "refund", "admin_adjustment", "signup_bonus", "referral_bonus"]).notNull(),
  description: varchar("description", { length: 500 }).notNull(),
  balanceAfter: int("balance_after").notNull(),
  stripeSessionId: varchar("stripe_session_id", { length: 255 }),
  pendingUntil: timestamp("pending_until"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdx: index("idx_tx_user").on(table.userId, table.createdAt),
  stripeIdx: uniqueIndex("idx_tx_stripe").on(table.stripeSessionId),
}));

export const creditRates = mysqlTable("credit_rates", {
  id: int("id").autoincrement().primaryKey(),
  rateKey: varchar("rate_key", { length: 50 }).notNull(),
  credits: int("credits").notNull(),
  label: varchar("label", { length: 100 }).notNull(),
  description: varchar("description", { length: 255 }),
  sortOrder: int("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => ({
  keyIdx: uniqueIndex("idx_cr_key").on(table.rateKey),
}));

export const searchCreditTiers = mysqlTable("search_credit_tiers", {
  id: int("id").autoincrement().primaryKey(),
  minJobs: int("min_jobs").notNull(),
  maxJobs: int("max_jobs"),
  credits: int("credits").notNull(),
  sortOrder: int("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export const signupSignals = mysqlTable("signup_signals", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  screenResolution: varchar("screen_resolution", { length: 20 }),
  timezone: varchar("timezone", { length: 50 }),
  language: varchar("language", { length: 20 }),
  platform: varchar("platform", { length: 50 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  ipIdx: index("idx_ip").on(table.ipAddress),
  userIdx: index("idx_signal_user").on(table.userId),
}));

export const fraudFlags = mysqlTable("fraud_flags", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  flagType: mysqlEnum("flag_type", ["profile_similarity", "referral_chain", "device_match", "email_alias"]).notNull(),
  details: text("details"),
  matchedUserId: int("matched_user_id"),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdx: index("idx_flag_user").on(table.userId),
  unresolvedIdx: index("idx_unresolved").on(table.resolved, table.createdAt),
}));

export const jobTitleGroups = mysqlTable("job_title_groups", {
  id: int("id").autoincrement().primaryKey(),
  groupName: varchar("group_name", { length: 200 }).notNull(),
  title: varchar("title", { length: 300 }).notNull(),
}, (table) => ({
  titleIdx: uniqueIndex("idx_jtg_title").on(table.title),
  groupIdx: index("idx_jtg_group").on(table.groupName),
}));
