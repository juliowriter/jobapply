"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Briefcase,
  Search,
  FileText,
  Sparkles,
  ClipboardList,
  Upload,
  SlidersHorizontal,
  ArrowRight,
  CheckCircle2,
  Zap,
  Shield,
  MessageSquare,
  Eye,
  Target,
  TrendingUp,
  XCircle,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import AppDemo from "@/components/app-demo";

// ---------------------------------------------------------------------------
// Scroll animation hook
// ---------------------------------------------------------------------------
function useScrollAnimation(threshold = 0.1) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, isVisible };
}

// ---------------------------------------------------------------------------
// Animated wrapper
// ---------------------------------------------------------------------------
function Animated({
  children,
  className = "",
  animation = "animate-fade-up",
  delay,
}: {
  children: React.ReactNode;
  className?: string;
  animation?: string;
  delay?: number;
}) {
  const { ref, isVisible } = useScrollAnimation();
  return (
    <div
      ref={ref}
      className={cn(isVisible ? animation : "scroll-hidden", className)}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
export default function AboutPage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-white">
      {/* ================================================================ */}
      {/* NAV */}
      {/* ================================================================ */}
      <nav
        className={cn(
          "fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur transition-shadow",
          scrolled && "shadow-sm"
        )}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/about" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary">
              <Briefcase className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-bold">JobApply</span>
              <span className="text-[10px] text-muted-foreground">
                by Tayon.ai
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Get Started Free</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* spacer for fixed nav */}
      <div className="h-16" />

      {/* ================================================================ */}
      {/* HERO */}
      {/* ================================================================ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-50 to-slate-100">
        {/* decorative blobs */}
        <div className="absolute top-20 -left-32 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-10 -right-32 w-80 h-80 bg-primary/5 rounded-full blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 lg:py-32">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left: text */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium">
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered Job Search
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-[1.1]">
                Stop Searching.
                <br />
                <span className="text-primary">Start Landing.</span>
              </h1>

              <p className="text-lg md:text-xl text-muted-foreground max-w-lg">
                JobApply finds the right jobs, generates ATS-optimized resumes
                and cover letters &mdash; so you can focus on acing the
                interview.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link href="/signup">
                  <Button size="lg" className="w-full sm:w-auto text-base px-8">
                    Create Your Free Account
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto text-base"
                  onClick={() => scrollTo("how-it-works")}
                >
                  See How It Works
                </Button>
              </div>

              <p className="text-sm text-muted-foreground">
                25 free credits on signup. No credit card required.
              </p>
            </div>

            {/* Right: app mockup */}
            <div className="hidden lg:block relative">
              {/* floating dots */}
              <div className="absolute -top-6 -right-6 w-24 h-24 bg-primary/5 rounded-full animate-float" />
              <div className="absolute -bottom-8 -left-8 w-20 h-20 bg-primary/10 rounded-full animate-float" style={{ animationDelay: "1.5s" }} />

              {/* browser window mockup */}
              <div className="bg-white rounded-xl shadow-2xl border overflow-hidden">
                {/* title bar */}
                <div className="flex items-center gap-2 px-4 py-3 bg-slate-50 border-b">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400" />
                  <div className="w-3 h-3 rounded-full bg-green-400" />
                  <span className="ml-2 text-xs text-muted-foreground">
                    jobapply.tayon.ai/dashboard/jobs
                  </span>
                </div>

                {/* simulated content */}
                <div className="p-5 space-y-4">
                  {/* job card 1 */}
                  <div className="p-4 rounded-lg border bg-white shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-sm">
                          Senior React Developer
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Acme Corp &middot; Remote &middot; 2h ago
                        </p>
                      </div>
                      <Badge className="bg-green-100 text-green-800 border-0 text-[11px]">
                        92% Match
                      </Badge>
                    </div>
                    <div className="flex gap-1.5 mt-3">
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">React</Badge>
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">TypeScript</Badge>
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">Next.js</Badge>
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">Remote</Badge>
                    </div>
                    <div className="flex items-center gap-1.5 mt-3 text-[11px] text-green-700">
                      <Sparkles className="h-3 w-3" />
                      <span>[AI] Strong match for your React &amp; TypeScript skills</span>
                    </div>
                  </div>

                  {/* job card 2 (dimmer) */}
                  <div className="p-4 rounded-lg border bg-slate-50/60">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-sm text-foreground/70">
                          Full Stack Engineer
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          TechStart Inc &middot; Hybrid &middot; 5h ago
                        </p>
                      </div>
                      <Badge className="bg-yellow-100 text-yellow-800 border-0 text-[11px]">
                        74% Match
                      </Badge>
                    </div>
                    <div className="flex gap-1.5 mt-3">
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">Node.js</Badge>
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">Python</Badge>
                      <Badge variant="secondary" className="text-[10px] px-2 py-0">AWS</Badge>
                    </div>
                  </div>

                  {/* status bar */}
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground pt-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    <span>AI filtered: 14 matches from 263 listings</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* STATS BAR */}
      {/* ================================================================ */}
      <section className="bg-white border-y">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Animated animation="animate-fade-up">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 text-center">
              {[
                { value: "30+", label: "Job Sources" },
                { value: "3-Layer", label: "AI Filtering" },
                { value: "12-Status", label: "Pipeline Tracking" },
                { value: "ATS-Ready", label: "Documents" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-2xl md:text-3xl font-bold text-primary">
                    {stat.value}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </Animated>
        </div>
      </section>

      {/* ================================================================ */}
      {/* FEATURES */}
      {/* ================================================================ */}
      <section className="bg-gradient-to-b from-white to-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <Animated className="text-center mb-12 md:mb-16">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              Everything You Need to Land Your Next Role
            </h2>
            <p className="text-lg text-muted-foreground mt-4 max-w-2xl mx-auto">
              From job discovery to offer acceptance, JobApply handles the
              entire pipeline.
            </p>
          </Animated>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Search,
                title: "Smart Multi-Source Search",
                desc: "Aggregates jobs from Indeed, LinkedIn, Monster, ZipRecruiter, Remotive, WeWorkRemotely, Craigslist, and many more. One search, all major platforms.",
              },
              {
                icon: Sparkles,
                title: "3-Layer AI Filtering",
                desc: "Hard filters eliminate irrelevant listings, keyword scoring ranks matches 0-100, then AI evaluates each job against your unique profile.",
              },
              {
                icon: FileText,
                title: "AI-Tailored Documents",
                desc: "Generate resumes and cover letters optimized to pass recruiter AI filters. Tailored to each job using your real experience. Never fabricates skills.",
              },
              {
                icon: ClipboardList,
                title: "Application Pipeline",
                desc: "Track every application through 12 stages from \"Interested\" to \"Offer Accepted\" with timeline events and notes.",
              },
              {
                icon: Upload,
                title: "One-Click Resume Import",
                desc: "Upload your existing PDF resume and AI extracts your entire career history. Experience, education, skills. Ready in seconds.",
              },
              {
                icon: SlidersHorizontal,
                title: "Smart Auto-Learn",
                desc: "Dismiss jobs with reasons and the AI learns your preferences. Add custom instructions per search to fine-tune results.",
              },
            ].map((feature, i) => (
              <Animated key={feature.title} delay={i * 100}>
                <div className="h-full p-6 rounded-xl bg-white border shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 mb-4">
                    <feature.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {feature.desc}
                  </p>
                </div>
              </Animated>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* ATS SECTION */}
      {/* ================================================================ */}
      <section className="bg-primary text-primary-foreground">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left: problem + solution */}
            <Animated>
              <div className="space-y-6">
                <Badge className="bg-white/15 text-primary-foreground border-white/20 text-sm">
                  The Hidden Problem
                </Badge>

                <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
                  Most Applications Never Reach a Human
                </h2>

                <p className="text-lg text-primary-foreground/80 leading-relaxed">
                  Up to 75% of resumes are automatically rejected by Applicant
                  Tracking Systems (ATS) before a recruiter ever sees them.
                  These AI filters scan for specific keywords, formatting, and
                  relevance to the job description.
                </p>

                <p className="text-base font-semibold text-primary-foreground/90">
                  JobApply&apos;s AI doesn&apos;t just generate documents &mdash;
                  it engineers them to pass these filters:
                </p>

                <div className="space-y-4">
                  {[
                    {
                      title: "Keyword optimization",
                      desc: "AI analyzes each job posting and weaves the right keywords naturally into your resume",
                    },
                    {
                      title: "Tailored to every job",
                      desc: "Each resume is uniquely generated to match the specific requirements, not a one-size-fits-all template",
                    },
                    {
                      title: "Your real experience, optimized",
                      desc: "Uses only your actual skills and history, but presents them in the language recruiters' systems are scanning for",
                    },
                  ].map((item) => (
                    <div key={item.title} className="flex gap-3">
                      <CheckCircle2 className="h-5 w-5 text-green-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-sm">{item.title}</p>
                        <p className="text-sm text-primary-foreground/70 mt-0.5">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Animated>

            {/* Right: ATS scan mockup */}
            <Animated animation="animate-scale-in">
              <div className="space-y-4">
                {/* PASS card */}
                <div className="bg-white/10 backdrop-blur rounded-xl border border-white/15 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-semibold text-primary-foreground/60 uppercase tracking-wide">
                      JobApply Resume
                    </p>
                    <Badge className="bg-green-500/20 text-green-300 border-green-400/30 text-xs font-bold">
                      <ShieldCheck className="h-3 w-3 mr-1" />
                      ATS: PASS
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    {[
                      "Keywords matched to job description",
                      "Skills aligned with requirements",
                      "Clean, parseable format",
                      "Experience relevant to role",
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0" />
                        <span className="text-sm text-primary-foreground/80">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* FAIL card */}
                <div className="bg-white/5 rounded-xl border border-white/10 p-6 opacity-80">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-semibold text-primary-foreground/40 uppercase tracking-wide">
                      Generic Resume
                    </p>
                    <Badge className="bg-red-500/20 text-red-300 border-red-400/30 text-xs font-bold">
                      <XCircle className="h-3 w-3 mr-1" />
                      ATS: FAIL
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    {[
                      "Missing critical keywords",
                      "Skills don't match job listing",
                      "Generic, not tailored",
                      "Filtered out automatically",
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-2.5">
                        <XCircle className="h-4 w-4 text-red-400/80 shrink-0" />
                        <span className="text-sm text-primary-foreground/70">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Animated>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* HOW IT WORKS — ANIMATED DEMO */}
      {/* ================================================================ */}
      <section id="how-it-works" className="bg-slate-50 scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <Animated className="text-center mb-10 md:mb-14">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              See How It Works
            </h2>
            <p className="text-lg text-muted-foreground mt-4 max-w-2xl mx-auto">
              From resume import to offer tracking — watch the entire workflow in action.
            </p>
          </Animated>

          <Animated>
            <AppDemo />
          </Animated>

          {/* Condensed text steps below */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-10 max-w-3xl mx-auto">
            {[
              { num: "1", label: "Import Resume" },
              { num: "2", label: "Set Up Search" },
              { num: "3", label: "AI Matches" },
              { num: "4", label: "Generate Docs" },
              { num: "5", label: "Track Apps" },
            ].map((s) => (
              <div key={s.num} className="text-center">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-xs mx-auto mb-1.5">
                  {s.num}
                </div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* AI TRUST */}
      {/* ================================================================ */}
      <section className="bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left: trust points */}
            <Animated>
              <div className="space-y-6">
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
                  AI That Works For You,
                  <br />
                  Not Against You
                </h2>

                <div className="space-y-5">
                  {[
                    {
                      icon: Target,
                      title: "Profile-driven intelligence",
                      desc: "Every search, score, and document is built from YOUR actual profile, not generic templates.",
                    },
                    {
                      icon: Shield,
                      title: "Honest document generation",
                      desc: "AI resumes use only your real skills and experience. Nothing is fabricated or exaggerated.",
                    },
                    {
                      icon: MessageSquare,
                      title: "Learns from your feedback",
                      desc: "Dismiss jobs with reasons and the AI adapts. Your custom instructions shape every future search.",
                    },
                    {
                      icon: Eye,
                      title: "Transparent scoring",
                      desc: "See match scores 0-100 and AI reasoning for every job. You always understand why a job was recommended.",
                    },
                  ].map((item) => (
                    <div key={item.title} className="flex gap-4">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <item.icon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{item.title}</p>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Animated>

            {/* Right: filtering funnel */}
            <Animated animation="animate-scale-in">
              <div className="bg-slate-50 rounded-xl border p-6 md:p-8 space-y-4">
                <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-6">
                  How AI Filtering Works
                </p>

                {[
                  {
                    width: "w-full",
                    bg: "bg-red-100",
                    text: "text-red-800",
                    label: "263 listings found",
                    note: "From all job sources",
                  },
                  {
                    width: "w-4/5",
                    bg: "bg-orange-100",
                    text: "text-orange-800",
                    label: "142 pass hard filters",
                    note: "Removes clearance, wrong fields, expired",
                  },
                  {
                    width: "w-3/5",
                    bg: "bg-yellow-100",
                    text: "text-yellow-800",
                    label: "56 scored above threshold",
                    note: "Keyword scoring ranks by your skills",
                  },
                  {
                    width: "w-2/5",
                    bg: "bg-green-100",
                    text: "text-green-800",
                    label: "14 perfect matches",
                    note: "AI Judge evaluates against your full profile",
                  },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div
                      className={cn(
                        "h-10 rounded-lg flex items-center px-4 text-sm font-medium",
                        bar.width,
                        bar.bg,
                        bar.text
                      )}
                    >
                      {bar.label}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 ml-1">
                      {bar.note}
                    </p>
                  </div>
                ))}
              </div>
            </Animated>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* PRICING / CREDITS */}
      {/* ================================================================ */}
      <section className="bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <Animated className="text-center mb-12 md:mb-16">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              Simple, Affordable Pricing
            </h2>
            <p className="text-lg text-muted-foreground mt-4 max-w-2xl mx-auto">
              Start with 25 free credits. No subscriptions, no hidden fees. Buy
              credits when you need them.
            </p>
          </Animated>

          {/* credit costs */}
          <Animated>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto mb-12">
              {[
                { action: "Resume Generation", cost: "5 credits" },
                { action: "Cover Letter", cost: "3 credits" },
                { action: "Job Search", cost: "0-5 credits" },
              ].map((item) => (
                <div
                  key={item.action}
                  className="text-center p-4 rounded-lg bg-white border"
                >
                  <p className="text-sm font-medium">{item.action}</p>
                  <p className="text-lg font-bold text-primary mt-1">
                    {item.cost}
                  </p>
                </div>
              ))}
            </div>
          </Animated>

          {/* plans */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                name: "Job Explorer",
                price: "$10",
                credits: 100,
                desc: "Try it out",
                popular: false,
              },
              {
                name: "Job Hunter",
                price: "$25",
                credits: 300,
                desc: "Active job seekers",
                popular: false,
              },
              {
                name: "Job Crusher",
                price: "$50",
                credits: 700,
                desc: "Serious campaigns",
                popular: true,
              },
              {
                name: "Offer Magnet",
                price: "$100",
                credits: 1500,
                desc: "Maximum power",
                popular: false,
              },
            ].map((plan, i) => (
              <Animated key={plan.name} delay={i * 100}>
                <div
                  className={cn(
                    "relative h-full p-6 rounded-xl bg-white border-2 text-center transition-shadow hover:shadow-md",
                    plan.popular ? "border-primary shadow-md" : "border-border"
                  )}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-primary text-primary-foreground text-[11px]">
                        Most Popular
                      </Badge>
                    </div>
                  )}
                  <Zap className="h-6 w-6 text-primary mx-auto mb-3" />
                  <h3 className="font-bold text-lg">{plan.name}</h3>
                  <p className="text-3xl font-bold text-primary mt-2">
                    {plan.price}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {plan.credits} credits
                  </p>
                  <p className="text-sm text-muted-foreground mt-3">
                    {plan.desc}
                  </p>
                </div>
              </Animated>
            ))}
          </div>

          <p className="text-center text-sm text-muted-foreground mt-6">
            *No subscriptions &mdash; pay as you go.
          </p>

          <Animated className="text-center mt-8">
            <Link href="/signup">
              <Button size="lg" className="text-base px-8">
                Start Free with 25 Credits
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </Animated>
        </div>
      </section>

      {/* ================================================================ */}
      {/* EXTRA FEATURES */}
      {/* ================================================================ */}
      <section className="bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <Animated className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              And There&apos;s More
            </h2>
          </Animated>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Upload,
                title: "Add Jobs From Anywhere",
                desc: "Paste a URL, upload a PDF, or type in job details manually. AI extracts everything automatically.",
              },
              {
                icon: TrendingUp,
                title: "Dashboard Analytics",
                desc: "See your pipeline distribution, source performance, and search stats at a glance.",
              },
              {
                icon: CheckCircle2,
                title: "Refer & Earn",
                desc: "Share your link with friends. You both get 50 free credits. No limit on referrals.",
              },
            ].map((feature, i) => (
              <Animated key={feature.title} delay={i * 100}>
                <div className="flex gap-4 p-5 rounded-xl border bg-slate-50">
                  <feature.icon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">{feature.title}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {feature.desc}
                    </p>
                  </div>
                </div>
              </Animated>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* FINAL CTA */}
      {/* ================================================================ */}
      <section className="bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 text-center">
          <Animated animation="animate-scale-in">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              Ready to Transform Your Job Search?
            </h2>
            <p className="text-lg text-primary-foreground/80 mt-4 max-w-xl mx-auto">
              Join JobApply today. 25 free credits, no credit card required.
            </p>
            <div className="mt-8">
              <Link href="/signup">
                <Button
                  size="lg"
                  className="bg-white text-primary hover:bg-white/90 text-base px-8"
                >
                  Create Your Free Account
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="flex items-center justify-center gap-4 mt-6 text-sm text-primary-foreground/60">
              <Link href="/privacy" className="hover:text-primary-foreground/80 transition-colors">
                Privacy Policy
              </Link>
              <span>&middot;</span>
              <Link href="/terms" className="hover:text-primary-foreground/80 transition-colors">
                Terms of Use
              </Link>
            </div>
          </Animated>
        </div>
      </section>

      {/* ================================================================ */}
      {/* FOOTER */}
      {/* ================================================================ */}
      <footer className="bg-slate-900 text-slate-400">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* brand */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-700">
                  <Briefcase className="h-4 w-4 text-slate-300" />
                </div>
                <span className="text-lg font-bold text-slate-200">
                  JobApply
                </span>
              </div>
              <p className="text-sm">
                AI-powered job application assistant by Tayon INC
              </p>
            </div>

            {/* links */}
            <div>
              <p className="text-sm font-semibold text-slate-200 mb-3">
                Links
              </p>
              <div className="space-y-2 text-sm">
                <Link
                  href="/about"
                  className="block hover:text-slate-200 transition-colors"
                >
                  About
                </Link>
                <Link
                  href="/privacy"
                  className="block hover:text-slate-200 transition-colors"
                >
                  Privacy Policy
                </Link>
                <Link
                  href="/terms"
                  className="block hover:text-slate-200 transition-colors"
                >
                  Terms of Use
                </Link>
              </div>
            </div>

            {/* account */}
            <div>
              <p className="text-sm font-semibold text-slate-200 mb-3">
                Account
              </p>
              <div className="space-y-2 text-sm">
                <Link
                  href="/signup"
                  className="block hover:text-slate-200 transition-colors"
                >
                  Create Account
                </Link>
                <Link
                  href="/login"
                  className="block hover:text-slate-200 transition-colors"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800 mt-8 pt-8 text-center text-xs">
            &copy; 2026 Tayon INC. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
