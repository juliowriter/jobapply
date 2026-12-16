import Link from "next/link";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-sm border p-8 md:p-12">
        <div className="mb-8">
          <Link href="/signup" className="text-sm text-primary hover:underline">&larr; Back to Sign Up</Link>
        </div>
        <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: March 18, 2026</p>

        <div className="prose prose-sm max-w-none space-y-6">
          <p>
            Tayon INC (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;) operates the JobApply platform at jobapply.tayon.ai
            (&quot;Service&quot;). This Privacy Policy describes how we collect, use, and protect your personal information.
          </p>

          <h2 className="text-xl font-semibold mt-8">1. Information We Collect</h2>

          <h3 className="text-lg font-medium">Account Information</h3>
          <p>When you create an account, we collect your name, email address, and password (stored as a secure hash).</p>

          <h3 className="text-lg font-medium">Profile Information</h3>
          <p>
            You may voluntarily provide professional information including: job title, location, phone number,
            work experience, education, skills, professional summary, and LinkedIn/GitHub/portfolio URLs.
          </p>

          <h3 className="text-lg font-medium">Uploaded Content</h3>
          <p>
            If you upload a resume (PDF), we process it using AI to extract profile data. The uploaded file is processed
            in memory and is not permanently stored. The extracted text data is saved to your profile.
          </p>

          <h3 className="text-lg font-medium">Job Search Data</h3>
          <p>
            We store your search configurations, discovered job listings, application tracking data, and
            AI-generated documents (resumes, cover letters).
          </p>

          <h3 className="text-lg font-medium">Device and Technical Information</h3>
          <p>
            When you create an account, we may collect your IP address, browser type, screen resolution,
            timezone, and language preferences for security and fraud prevention purposes.
          </p>

          <h3 className="text-lg font-medium">Payment Information</h3>
          <p>
            Credit purchases are processed by Stripe. We do not store your credit card number, expiration date,
            or CVC. We only store the Stripe session ID for transaction reconciliation.
          </p>

          <h2 className="text-xl font-semibold mt-8">2. How We Use Your Information</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>To provide and maintain the Service</li>
            <li>To search for job listings matching your preferences</li>
            <li>To generate tailored resumes and cover letters using AI (Anthropic Claude API)</li>
            <li>To evaluate job-candidate fit using AI (OpenAI API)</li>
            <li>To process credit purchases via Stripe</li>
            <li>To send account verification and service-related emails</li>
            <li>To detect and prevent fraud, abuse, and multi-account violations</li>
            <li>To improve our Service</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">3. AI Processing</h2>
          <p>
            Your profile data and job listing information are sent to third-party AI providers
            (Anthropic for document generation, OpenAI for job evaluation) to provide core Service functionality.
            These providers process data according to their own privacy policies and data processing agreements.
            We send only the minimum data necessary for each operation.
          </p>

          <h2 className="text-xl font-semibold mt-8">4. Data Sharing</h2>
          <p>We do not sell your personal information. We share data only with:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Anthropic</strong> (Claude API) - for resume and cover letter generation</li>
            <li><strong>OpenAI</strong> - for job matching evaluation</li>
            <li><strong>Stripe</strong> - for payment processing</li>
            <li><strong>Job search APIs</strong> (JSearch, Remotive, WeWorkRemotely, Craigslist) - search queries only, no personal data</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">5. Cookies</h2>
          <p>
            We use a single HTTP-only authentication cookie (<code>jobapply_token</code>) containing a JSON Web Token
            to maintain your login session. We do not use tracking cookies or third-party analytics.
          </p>

          <h2 className="text-xl font-semibold mt-8">6. Data Security</h2>
          <p>
            We implement industry-standard security measures including password hashing (bcrypt), encrypted credential
            storage, HTTPS encryption, and HTTP-only cookies. However, no method of transmission over the Internet
            is 100% secure.
          </p>

          <h2 className="text-xl font-semibold mt-8">7. Data Retention</h2>
          <p>
            Your account data is retained as long as your account is active. You may request deletion of your
            account and all associated data by contacting us at support@tayon.ai. We will process deletion
            requests within 30 days.
          </p>

          <h2 className="text-xl font-semibold mt-8">8. Your Rights</h2>
          <p>Depending on your jurisdiction, you may have the right to:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Access your personal data</li>
            <li>Correct inaccurate data</li>
            <li>Request deletion of your data</li>
            <li>Export your data in a portable format</li>
            <li>Object to certain processing activities</li>
          </ul>
          <p>To exercise these rights, contact us at support@tayon.ai.</p>

          <h2 className="text-xl font-semibold mt-8">9. Children&apos;s Privacy</h2>
          <p>
            The Service is not intended for individuals under 18 years of age. We do not knowingly collect
            personal information from children.
          </p>

          <h2 className="text-xl font-semibold mt-8">10. Changes to This Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. We will notify you of material changes by
            posting the new policy on this page with an updated &quot;Last updated&quot; date.
          </p>

          <h2 className="text-xl font-semibold mt-8">11. Contact Us</h2>
          <p>
            If you have questions about this Privacy Policy, contact us at:<br />
            <strong>Tayon INC</strong><br />
            Email: <a href="mailto:support@tayon.ai" className="text-primary hover:underline">support@tayon.ai</a>
          </p>
        </div>
      </div>
    </div>
  );
}
