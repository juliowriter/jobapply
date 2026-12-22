"use client";

import { User, Upload, Star, Briefcase, GraduationCap, Lightbulb, CheckCircle2, AlertCircle } from "lucide-react";
import { useCreditRates } from "@/hooks/use-credit-rates";

export function CreateProfileTab() {
  const { getRateCredits } = useCreditRates();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <User className="h-6 w-6 text-primary" />
          Create Your Profile
        </h2>
        <p className="text-muted-foreground mt-1">
          Your profile is the foundation of everything JobApply does for you. The AI uses your profile data to generate tailored resumes, cover letters, and to match you with the best job opportunities.
        </p>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 flex gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Important:</strong> The more detailed your profile, the better the AI can tailor your documents and find matching jobs. Take the time to fill in everything thoroughly.
        </span>
      </div>

      {/* Getting Started */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Getting Started</h3>
        <p className="text-sm text-muted-foreground">
          Navigate to <strong>Profile</strong> in the sidebar to access your profile editor. Your profile has four main sections: Personal Info, Skills, Work Experience, and Education.
        </p>
      </section>

      {/* Option 1: Resume Import */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Upload className="h-5 w-5 text-primary" />
          Option 1: Import from Resume (Recommended)
        </h3>
        <p className="text-sm text-muted-foreground">
          The fastest way to set up your profile is to import your existing resume. The AI will automatically extract all your information.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Go to <strong>Profile</strong> in the sidebar</li>
          <li>Click the <strong>&quot;Import from Resume&quot;</strong> button at the top of the page</li>
          <li>Select your resume file (PDF format)</li>
          <li>Wait for the AI to process your resume — you&apos;ll see a progress bar with steps: <em>Reading PDF → Extracting Data → Saving to Profile</em></li>
          <li>Once complete, review the extracted information and make any corrections</li>
        </ol>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Resume import costs {getRateCredits("resume_import")} credits, but it&apos;s <strong>free during onboarding</strong> (when you first sign up). Take advantage of this!
          </span>
        </div>
      </section>

      {/* Option 2: Manual Entry */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Option 2: Fill in Manually</h3>
        <p className="text-sm text-muted-foreground">
          You can also fill in your profile manually, section by section. This is free and gives you full control.
        </p>
      </section>

      {/* Personal Info */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <User className="h-5 w-5 text-primary" />
          Section 1: Personal Information
        </h3>
        <p className="text-sm text-muted-foreground">
          Fill in your basic information that will appear on your generated resumes and cover letters.
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Full Name</strong> — Your professional name as it should appear on documents</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Current Title</strong> — Your current or most recent job title (e.g., &quot;Senior Frontend Developer&quot;)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Contact Email</strong> — The email you want on your resume (can differ from your login email)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Phone Number</strong> — Your contact phone number for recruiters</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Location</strong> — Your city/state or &quot;Remote&quot; (used for job matching)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Years of Experience</strong> — Total years in your field (affects seniority-based job matching)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Preferred Work Type</strong> — Remote, Hybrid, or On-site preference</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Desired Salary</strong> — Your target compensation (helps the AI evaluate opportunities)</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span><strong>Professional Summary</strong> — A brief overview of your career and goals</span>
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">
          Click <strong>&quot;Save Changes&quot;</strong> after filling in your information.
        </p>
      </section>

      {/* Skills */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Star className="h-5 w-5 text-primary" />
          Section 2: Skills
        </h3>
        <p className="text-sm text-muted-foreground">
          Your skills are crucial for job matching. The AI scoring system uses your skills to calculate how well you match each job listing.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Click <strong>&quot;Add Skill&quot;</strong> button</li>
          <li>Enter the skill name (e.g., &quot;React&quot;, &quot;Python&quot;, &quot;Project Management&quot;)</li>
          <li>Select a <strong>category</strong>: Technical, Soft Skill, Tool, Language, or Other</li>
          <li>Set your <strong>proficiency level</strong>: Beginner, Intermediate, Advanced, or Expert</li>
          <li>Click <strong>&quot;Add&quot;</strong> to save the skill</li>
        </ol>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Add all relevant skills, even soft skills. The job matching AI compares your skills against job descriptions to calculate match scores. More skills = more accurate matching.
          </span>
        </div>
      </section>

      {/* Work Experience */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-primary" />
          Section 3: Work Experience
        </h3>
        <p className="text-sm text-muted-foreground">
          Add your work history. This information is used by the AI to generate compelling, experience-based resumes and cover letters.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Click <strong>&quot;Add Experience&quot;</strong> button</li>
          <li>Enter the <strong>company name</strong> and your <strong>job title</strong></li>
          <li>Set the <strong>start date</strong> and <strong>end date</strong> (or check &quot;Current&quot; if you still work there)</li>
          <li>Add <strong>key achievements</strong> — click &quot;Add Achievement&quot; for each bullet point. Be specific with numbers and results (e.g., &quot;Increased conversion rate by 25%&quot;)</li>
          <li>Add <strong>technologies</strong> used in this role — these appear on your generated resume</li>
          <li>Click <strong>&quot;Save&quot;</strong> to add the experience</li>
        </ol>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Focus on measurable achievements rather than just responsibilities. The AI uses these to craft compelling bullet points tailored to each specific job you apply for.
          </span>
        </div>
      </section>

      {/* Education */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-primary" />
          Section 4: Education
        </h3>
        <p className="text-sm text-muted-foreground">
          Add your educational background. This appears on your generated resumes.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Click <strong>&quot;Add Education&quot;</strong> button</li>
          <li>Enter the <strong>institution name</strong> (e.g., &quot;MIT&quot;, &quot;Stanford University&quot;)</li>
          <li>Enter your <strong>degree</strong> (e.g., &quot;Bachelor of Science&quot;) and <strong>field of study</strong> (e.g., &quot;Computer Science&quot;)</li>
          <li>Set the <strong>start</strong> and <strong>end dates</strong></li>
          <li>Optionally add your <strong>GPA</strong> if relevant</li>
          <li>Click <strong>&quot;Save&quot;</strong></li>
        </ol>
      </section>

      {/* Summary */}
      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 flex gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>You&apos;re all set!</strong> Once your profile is complete, the AI has everything it needs to generate tailored resumes and cover letters for any job. You can always come back to update your profile as your experience grows.
        </span>
      </div>
    </div>
  );
}
