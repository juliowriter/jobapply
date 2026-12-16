import { db, pool } from "@/lib/db";
import { users, jobListings, applications, searchConfigs, searchRuns } from "@/lib/schema";
import { eq, sql, desc, and, gte } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase, ClipboardList, Search, TrendingUp, Users, ShieldAlert, CreditCard, FileText, UserPlus, AlertTriangle, Ban, Activity } from "lucide-react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { TutorialTrigger } from "@/components/tutorial/tutorial-trigger";

export const dynamic = "force-dynamic";

async function AdminDashboard() {
  const connection = await pool.getConnection();
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // Signup stats
    const [signupRows] = await connection.execute(
      `SELECT
        SUM(created_at >= ?) as today,
        SUM(created_at >= ?) as last7d,
        SUM(created_at >= ?) as this_month,
        SUM(created_at >= ? AND created_at <= ?) as last_month
       FROM users`,
      [todayStart, weekAgo, monthStart, lastMonthStart, lastMonthEnd]
    );
    const signups = (signupRows as Record<string, number>[])[0];

    // Platform stats
    const [platformRows] = await connection.execute(
      `SELECT
        COUNT(*) as total_users,
        SUM(email_verified = 0) as unverified,
        SUM(blocked_at IS NOT NULL) as blocked
       FROM users`
    );
    const platform = (platformRows as Record<string, number>[])[0];

    const [flagRows] = await connection.execute(
      `SELECT COUNT(DISTINCT user_id) as flagged FROM fraud_flags WHERE resolved = FALSE`
    );
    const flagged = (flagRows as Record<string, number>[])[0].flagged;

    // Credit stats
    const [creditRows] = await connection.execute(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'purchase' AND amount > 0 THEN amount ELSE 0 END), 0) as purchased,
        COALESCE(SUM(CASE WHEN type = 'usage' THEN ABS(amount) ELSE 0 END), 0) as spent,
        COALESCE(SUM(CASE WHEN type IN ('signup_bonus', 'referral_bonus', 'admin_adjustment') AND amount > 0 THEN amount ELSE 0 END), 0) as free_given
       FROM credit_transactions`
    );
    const credits = (creditRows as Record<string, number>[])[0];

    // Revenue estimate (purchases × plan pricing)
    const [revenueRows] = await connection.execute(
      `SELECT COALESCE(SUM(ct.amount * cp.price_cents / cp.credits), 0) as revenue_cents
       FROM credit_transactions ct
       JOIN credit_plans cp ON ct.amount = cp.credits
       WHERE ct.type = 'purchase' AND ct.amount > 0`
    );
    let revenueCents = (revenueRows as Record<string, number>[])[0].revenue_cents || 0;
    // Fallback: rough estimate if join doesn't match
    if (revenueCents === 0 && credits.purchased > 0) {
      // Average $1 per 10 credits as rough estimate
      revenueCents = credits.purchased * 10;
    }

    // Activity stats
    const [activityRows] = await connection.execute(
      `SELECT
        (SELECT COUNT(*) FROM generated_documents) as total_docs,
        (SELECT COUNT(*) FROM search_runs) as total_searches,
        (SELECT COUNT(*) FROM generated_documents WHERE created_at >= ?) as docs_week,
        (SELECT COUNT(*) FROM search_runs WHERE started_at >= ?) as searches_week`,
      [weekAgo, weekAgo]
    );
    const activity = (activityRows as Record<string, number>[])[0];

    // Recent signups
    const [recentRows] = await connection.execute(
      `SELECT id, name, email, email_verified, credits, created_at, blocked_at
       FROM users ORDER BY created_at DESC LIMIT 10`
    );
    const recentSignups = recentRows as {
      id: number;
      name: string;
      email: string;
      email_verified: boolean | number;
      credits: number;
      created_at: string;
      blocked_at: string | null;
    }[];

    return (
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-6 md:mb-8">Admin Dashboard</h1>

        {/* Row 1: Signup Stats */}
        <h2 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wide">User Signups</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
          {[
            { label: "Today", value: Number(signups.today) || 0, icon: UserPlus },
            { label: "Last 7 Days", value: Number(signups.last7d) || 0, icon: UserPlus },
            { label: "This Month", value: Number(signups.this_month) || 0, icon: UserPlus },
            { label: "Last Month", value: Number(signups.last_month) || 0, icon: UserPlus },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Row 2: Platform Stats */}
        <h2 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wide">Platform</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl md:text-3xl font-bold">{Number(platform.total_users)}</div>
            </CardContent>
          </Card>
          <Link href="/dashboard/admin/users?filter=unverified">
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Unverified</CardTitle>
                <ShieldAlert className="h-4 w-4 text-yellow-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold">{Number(platform.unverified) || 0}</div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/dashboard/admin/users?filter=flagged">
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Fraud Flags</CardTitle>
                <AlertTriangle className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold text-red-600">{Number(flagged) || 0}</div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/dashboard/admin/users?filter=blocked">
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Blocked</CardTitle>
                <Ban className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold">{Number(platform.blocked) || 0}</div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Row 3: Credit Stats */}
        <h2 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wide">Credits</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
          {[
            { label: "Purchased", value: Number(credits.purchased) || 0, icon: CreditCard },
            { label: "Spent by Users", value: Number(credits.spent) || 0, icon: CreditCard },
            { label: "Est. Revenue", value: `$${(Number(revenueCents) / 100).toFixed(2)}`, icon: CreditCard },
            { label: "Free Given", value: Number(credits.free_given) || 0, icon: CreditCard },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Row 4: Activity Stats */}
        <h2 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wide">Activity</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
          {[
            { label: "Documents Generated", value: Number(activity.total_docs) || 0, icon: FileText },
            { label: "Searches Run", value: Number(activity.total_searches) || 0, icon: Search },
            { label: "Docs This Week", value: Number(activity.docs_week) || 0, icon: Activity },
            { label: "Searches This Week", value: Number(activity.searches_week) || 0, icon: Activity },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Recent Signups */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Recent Signups</CardTitle>
            <Link href="/dashboard/admin/users" className="text-sm text-primary hover:underline">
              View all users
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentSignups.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between p-3 rounded-md bg-muted/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{u.name}</span>
                      {!u.email_verified && (
                        <Badge variant="outline" className="text-yellow-600 border-yellow-300 text-xs">
                          Unverified
                        </Badge>
                      )}
                      {u.blocked_at && (
                        <Badge variant="destructive" className="text-xs">Blocked</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-medium">{u.credits} cr</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(u.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  } finally {
    connection.release();
  }
}

async function UserDashboard({ userId }: { userId: number }) {
  const [jobCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(jobListings)
    .where(and(eq(jobListings.userId, userId), eq(jobListings.isHidden, false)));

  const [appCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(applications)
    .where(eq(applications.userId, userId));

  const [configCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(searchConfigs)
    .where(and(eq(searchConfigs.userId, userId), eq(searchConfigs.isActive, true)));

  // High-match jobs (score >= 60)
  const [highMatchCount] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(jobListings)
    .where(and(eq(jobListings.userId, userId), eq(jobListings.isHidden, false), gte(jobListings.matchScore, "60")));

  // Application pipeline
  const pipelineRaw = await db
    .select({
      status: applications.status,
      count: sql<number>`COUNT(*)`,
    })
    .from(applications)
    .where(eq(applications.userId, userId))
    .groupBy(applications.status);

  const pipeline: Record<string, number> = {};
  for (const row of pipelineRaw) {
    pipeline[row.status] = row.count;
  }

  // Search configuration stats
  const configStats = await db
    .select({
      configId: searchConfigs.id,
      name: searchConfigs.name,
      isActive: searchConfigs.isActive,
      runs: sql<number>`COUNT(*)`,
      totalFound: sql<number>`COALESCE(SUM(${searchRuns.jobsFound}), 0)`,
      totalNew: sql<number>`COALESCE(SUM(${searchRuns.jobsNew}), 0)`,
    })
    .from(searchRuns)
    .innerJoin(searchConfigs, eq(searchRuns.searchConfigId, searchConfigs.id))
    .where(eq(searchConfigs.userId, userId))
    .groupBy(searchConfigs.id, searchConfigs.name, searchConfigs.isActive);

  // Recent jobs
  const recentJobs = await db
    .select()
    .from(jobListings)
    .where(and(eq(jobListings.userId, userId), eq(jobListings.isHidden, false)))
    .orderBy(desc(jobListings.discoveredAt))
    .limit(10);

  // Recent applications
  const recentApps = await db
    .select({
      id: applications.id,
      status: applications.status,
      jobTitle: jobListings.title,
      company: jobListings.company,
      updatedAt: applications.updatedAt,
    })
    .from(applications)
    .innerJoin(jobListings, eq(applications.jobListingId, jobListings.id))
    .where(eq(applications.userId, userId))
    .orderBy(desc(applications.updatedAt))
    .limit(5);

  const stats = [
    { label: "Job Listings", value: jobCount.count, icon: Briefcase, href: "/dashboard/jobs" },
    { label: "Applications", value: appCount.count, icon: ClipboardList, href: "/dashboard/applications" },
    { label: "Active Searches", value: configCount.count, icon: Search, href: "/dashboard/search-configs" },
    { label: "High Match (60%+)", value: highMatchCount.count, icon: TrendingUp, href: "/dashboard/jobs?sortBy=match_score" },
  ];

  const pipelineStages = [
    { key: "interested", label: "Interested", color: "bg-blue-500" },
    { key: "resume_generated", label: "Resume Ready", color: "bg-indigo-500" },
    { key: "applied", label: "Applied", color: "bg-yellow-500" },
    { key: "phone_screen", label: "Phone Screen", color: "bg-purple-500" },
    { key: "technical_interview", label: "Technical", color: "bg-violet-500" },
    { key: "onsite_interview", label: "Onsite", color: "bg-fuchsia-500" },
    { key: "offer_received", label: "Offer", color: "bg-green-500" },
    { key: "offer_accepted", label: "Accepted", color: "bg-emerald-600" },
    { key: "rejected", label: "Rejected", color: "bg-red-500" },
    { key: "ghosted", label: "Ghosted", color: "bg-gray-400" },
  ];

  const totalPipeline = Object.values(pipeline).reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6 md:mb-8 gap-2">
        <h1 className="text-2xl md:text-3xl font-bold">Dashboard</h1>
        <TutorialTrigger className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors" />
      </div>

      {/* Stats cards */}
      <div data-tour="dashboard-stats" className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Application Pipeline + Search Configurations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mb-6 md:mb-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Application Pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            {totalPipeline === 0 ? (
              <p className="text-sm text-muted-foreground">No applications yet.</p>
            ) : (
              <div className="space-y-3">
                {pipelineStages.map((stage) => {
                  const count = pipeline[stage.key] || 0;
                  if (count === 0) return null;
                  const pct = Math.round((count / totalPipeline) * 100);
                  return (
                    <div key={stage.key}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span>{stage.label}</span>
                        <span className="font-medium">{count}</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div
                          className={`${stage.color} h-2 rounded-full transition-all`}
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Search Configurations</CardTitle>
          </CardHeader>
          <CardContent>
            {configStats.length === 0 ? (
              <p className="text-sm text-muted-foreground">No search configurations yet.</p>
            ) : (
              <div className="space-y-3">
                {configStats.map((cfg) => (
                  <Link
                    key={cfg.configId}
                    href="/dashboard/search-configs"
                    className="flex items-center justify-between p-2 rounded-md bg-muted/50 hover:bg-accent transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{cfg.name}</p>
                        <Badge variant={cfg.isActive ? "success" : "secondary"} className="text-[10px] shrink-0">
                          {cfg.isActive ? "Active" : "Paused"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {cfg.runs} runs
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="text-sm font-medium">{cfg.totalNew} new</p>
                      <p className="text-xs text-muted-foreground">{cfg.totalFound} found</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Jobs + Applications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Jobs</CardTitle>
          </CardHeader>
          <CardContent>
            {recentJobs.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No jobs found yet. Create a{" "}
                <Link href="/dashboard/search-configs" className="text-primary underline">
                  search configuration
                </Link>{" "}
                to start finding jobs.
              </p>
            ) : (
              <div className="space-y-3">
                {recentJobs.map((job) => (
                  <Link
                    key={job.id}
                    href={`/dashboard/jobs/${job.id}`}
                    className="flex items-center justify-between p-3 rounded-md hover:bg-accent transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{job.title}</p>
                      <p className="text-xs text-muted-foreground">{job.company}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      {job.matchScore && (
                        <Badge variant={Number(job.matchScore) >= 70 ? "success" : "secondary"}>
                          {Number(job.matchScore)}%
                        </Badge>
                      )}
                      {(() => {
                        try {
                          const raw = typeof job.rawData === "string" ? JSON.parse(job.rawData) : job.rawData;
                          const pub = raw?.job_publisher;
                          if (pub) return <Badge variant="outline">{pub}</Badge>;
                        } catch { /* ignore */ }
                        return null;
                      })()}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Applications</CardTitle>
          </CardHeader>
          <CardContent>
            {recentApps.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No applications yet. Browse{" "}
                <Link href="/dashboard/jobs" className="text-primary underline">
                  job listings
                </Link>{" "}
                to get started.
              </p>
            ) : (
              <div className="space-y-3">
                {recentApps.map((app) => (
                  <Link
                    key={app.id}
                    href={`/dashboard/applications/${app.id}`}
                    className="flex items-center justify-between p-3 rounded-md hover:bg-accent transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{app.jobTitle}</p>
                      <p className="text-xs text-muted-foreground">{app.company}</p>
                    </div>
                    <Badge variant="outline">{app.status?.replace(/_/g, " ")}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Check if user is admin
  const [dbUser] = await db
    .select({ isAdmin: users.isAdmin })
    .from(users)
    .where(eq(users.id, user.userId))
    .limit(1);

  if (dbUser?.isAdmin) {
    return <AdminDashboard />;
  }

  return <UserDashboard userId={user.userId} />;
}
