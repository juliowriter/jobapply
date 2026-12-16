import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { Briefcase, Gift, Users, FileText, Search } from "lucide-react";

export default async function ReferralLandingPage(
  props: {
    params: Promise<{ code: string }>;
  }
) {
  const params = await props.params;
  const { code } = params;

  // Validate referral code
  const [referrer] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.referralCode, code))
    .limit(1);

  if (!referrer) {
    redirect("/signup");
  }

  const firstName = referrer.name.split(" ")[0];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex flex-col">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-lg text-center space-y-8">
          {/* Logo */}
          <div className="flex items-center justify-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary">
              <Briefcase className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <span className="text-2xl font-bold">JobApply</span>
              <span className="text-xs text-muted-foreground ml-1">by Tayon.ai</span>
            </div>
          </div>

          {/* Main message */}
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-50 border border-green-200 text-green-700 text-sm font-medium">
              <Gift className="h-4 w-4" />
              Special Invitation
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              {firstName} invited you to JobApply
            </h1>
            <p className="text-lg text-muted-foreground max-w-md mx-auto">
              AI-powered job search and application assistant. Sign up now and you both get{" "}
              <strong className="text-foreground">50 free credits</strong> — double the usual amount!
            </p>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            <div className="p-4 rounded-lg bg-white border shadow-sm">
              <Search className="h-5 w-5 text-primary mb-2" />
              <p className="text-sm font-medium">Smart Job Search</p>
              <p className="text-xs text-muted-foreground">AI finds and ranks jobs matching your profile</p>
            </div>
            <div className="p-4 rounded-lg bg-white border shadow-sm">
              <FileText className="h-5 w-5 text-primary mb-2" />
              <p className="text-sm font-medium">AI Resumes</p>
              <p className="text-xs text-muted-foreground">Tailored resumes for each application</p>
            </div>
            <div className="p-4 rounded-lg bg-white border shadow-sm">
              <Users className="h-5 w-5 text-primary mb-2" />
              <p className="text-sm font-medium">Application Tracking</p>
              <p className="text-xs text-muted-foreground">Manage your entire pipeline in one place</p>
            </div>
          </div>

          {/* CTA */}
          <div className="space-y-3">
            <Link
              href={`/signup?ref=${code}`}
              className="inline-flex items-center justify-center rounded-md bg-primary px-8 py-3 text-base font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
            >
              Create Free Account
            </Link>
            <p className="text-xs text-muted-foreground">
              No credit card required. Get 50 free credits instantly.
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-4 text-xs text-muted-foreground">
        Powered by Tayon.ai — Tayon INC — All rights reserved
      </div>
    </div>
  );
}
