import Link from "next/link";

export default function TermsOfUsePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-sm border p-8 md:p-12">
        <div className="mb-8">
          <Link href="/signup" className="text-sm text-primary hover:underline">&larr; Back to Sign Up</Link>
        </div>
        <h1 className="text-3xl font-bold mb-2">Terms of Use</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: March 18, 2026</p>

        <div className="prose prose-sm max-w-none space-y-6">
          <p>
            These Terms of Use (&quot;Terms&quot;) govern your access to and use of the JobApply platform operated
            by Tayon INC (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;) at jobapply.tayon.ai (&quot;Service&quot;).
            By creating an account, you agree to these Terms.
          </p>

          <h2 className="text-xl font-semibold mt-8">1. Account Responsibility</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>You must provide accurate information when creating your account.</li>
            <li><strong>One account per person.</strong> Creating multiple accounts is a violation of these Terms.</li>
            <li>You are responsible for maintaining the security of your password and account.</li>
            <li>You must be at least 18 years old to use the Service.</li>
            <li>You must not use the Service for any unlawful purpose.</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">2. Credit System</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>The Service operates on a credit-based system. Actions such as generating resumes, cover letters, and job searches consume credits.</li>
            <li>Credits are <strong>non-refundable digital goods</strong>. Once purchased, credits cannot be refunded or exchanged for cash.</li>
            <li>Credit purchases are processed securely through Stripe.</li>
            <li>Tayon INC reserves the right to <strong>modify credit costs</strong> for existing services, <strong>introduce new credit-charged features</strong>, and <strong>adjust pricing tiers</strong> at any time. Updated rates take effect immediately and apply to future actions. Continued use of the Service after rate changes constitutes acceptance of the new rates.</li>
            <li>Free signup credits are provided as a one-time welcome bonus and cannot be abused through multiple account creation.</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">3. Referral Program</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>You may refer others to the Service using your unique referral link.</li>
            <li>Both the referrer and the referred user receive bonus credits when a referred user creates and verifies an account.</li>
            <li><strong>Referral abuse is strictly prohibited.</strong> This includes but is not limited to: creating fake accounts using your referral link, using multiple email addresses to self-refer, and coordinating with others to exploit the referral system.</li>
            <li>We reserve the right to delay, withhold, or revoke referral credits if we detect suspicious activity.</li>
            <li>Accounts found to be engaged in referral abuse may be suspended or terminated, and all associated credits forfeited.</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">4. AI-Generated Content</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>The Service uses AI (Anthropic Claude, OpenAI) to generate resumes, cover letters, and job evaluations.</li>
            <li>AI-generated content is provided as a <strong>starting point</strong>. You are responsible for reviewing, editing, and verifying all generated content before use.</li>
            <li>We do not guarantee the accuracy, completeness, or suitability of AI-generated content.</li>
            <li>Generated documents are based on the profile information you provide. The quality of output depends on the quality of your input.</li>
            <li>We make reasonable efforts to prevent the AI from fabricating skills or experience, but you should always verify the final output.</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">5. Job Listings</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Job listings are aggregated from third-party sources and may not always be current or accurate.</li>
            <li>We do not guarantee the availability or accuracy of any job listing.</li>
            <li>We are not responsible for the hiring decisions of any employer.</li>
            <li>Match scores and AI evaluations are estimates and should not be relied upon as the sole basis for application decisions.</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">6. Acceptable Use</h2>
          <p>You agree not to:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Create multiple accounts or use the Service on behalf of others without authorization</li>
            <li>Use automated tools, bots, or scripts to interact with the Service</li>
            <li>Attempt to circumvent security measures or abuse the credit system</li>
            <li>Use the Service to harass, spam, or harm others</li>
            <li>Reverse-engineer, decompile, or disassemble any part of the Service</li>
            <li>Upload malicious files or content</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">7. Fraud Detection</h2>
          <p>
            We employ automated systems to detect and prevent fraud, abuse, and Terms violations. This may include
            analysis of account activity, device information, and behavioral patterns. Accounts flagged for
            suspicious activity may be subject to credit holds, investigation, and potential suspension.
          </p>

          <h2 className="text-xl font-semibold mt-8">8. Intellectual Property</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>You retain ownership of the personal information and content you provide to the Service.</li>
            <li>AI-generated documents are produced for your personal use in job applications.</li>
            <li>The Service, its design, code, and branding are the property of Tayon INC.</li>
          </ul>

          <h2 className="text-xl font-semibold mt-8">9. Limitation of Liability</h2>
          <p>
            THE SERVICE IS PROVIDED &quot;AS IS&quot; WITHOUT WARRANTIES OF ANY KIND. TO THE MAXIMUM EXTENT PERMITTED
            BY LAW, TAYON INC SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE
            DAMAGES ARISING FROM YOUR USE OF THE SERVICE, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, OR
            JOB OPPORTUNITIES.
          </p>
          <p>
            Our total liability for any claim arising from these Terms or the Service shall not exceed the amount
            you paid us in the 12 months preceding the claim.
          </p>

          <h2 className="text-xl font-semibold mt-8">10. Account Termination</h2>
          <p>
            We reserve the right to suspend or terminate your account at any time for violation of these Terms,
            including but not limited to: multi-account abuse, referral fraud, or any activity that harms the
            Service or its users. Upon termination, unused credits are forfeited.
          </p>
          <p>
            You may delete your account at any time by contacting support@tayon.ai. Account deletion is permanent
            and cannot be reversed.
          </p>

          <h2 className="text-xl font-semibold mt-8">11. Changes to These Terms</h2>
          <p>
            We may modify these Terms at any time. Material changes will be communicated via the Service or email.
            Continued use of the Service after changes constitutes acceptance of the updated Terms.
          </p>

          <h2 className="text-xl font-semibold mt-8">12. Governing Law</h2>
          <p>
            These Terms are governed by the laws of the United States. Any disputes shall be resolved through
            binding arbitration in accordance with applicable arbitration rules.
          </p>

          <h2 className="text-xl font-semibold mt-8">13. Contact Us</h2>
          <p>
            If you have questions about these Terms, contact us at:<br />
            <strong>Tayon INC</strong><br />
            Email: <a href="mailto:support@tayon.ai" className="text-primary hover:underline">support@tayon.ai</a>
          </p>
        </div>
      </div>
    </div>
  );
}
