"use client";

import { KeyRound, Mail, Lock, Lightbulb, CheckCircle2, AlertCircle } from "lucide-react";

export function ChangePasswordTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <KeyRound className="h-6 w-6 text-primary" />
          Change Password &amp; Account Settings
        </h2>
        <p className="text-muted-foreground mt-1">
          Manage your login credentials from the Account page. You can update your login email and change your password at any time.
        </p>
      </div>

      {/* Navigation */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Accessing Account Settings</h3>
        <p className="text-sm text-muted-foreground">
          Click <strong>Account</strong> at the bottom of the sidebar (gear icon). This page manages your <strong>login credentials</strong> — it&apos;s separate from your Profile which contains your resume information.
        </p>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Note:</strong> Your <strong>Account email</strong> (login) is different from your <strong>Profile email</strong> (shown on resumes). Changing your account email only affects how you log in, not what appears on your documents.
          </span>
        </div>
      </section>

      {/* Change Email */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Mail className="h-5 w-5 text-primary" />
          Changing Your Login Email
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Go to the <strong>Account</strong> page</li>
          <li>In the <strong>&quot;Change Email&quot;</strong> section, you&apos;ll see your current login email</li>
          <li>Enter your <strong>new email address</strong> in the field</li>
          <li>Click <strong>&quot;Update Email&quot;</strong></li>
          <li>The change takes effect immediately — use the new email next time you log in</li>
        </ol>
      </section>

      {/* Change Password */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Lock className="h-5 w-5 text-primary" />
          Changing Your Password
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-sm ml-2">
          <li>Go to the <strong>Account</strong> page</li>
          <li>In the <strong>&quot;Change Password&quot;</strong> section:</li>
          <li>Enter your <strong>current password</strong> (for verification)</li>
          <li>Enter your <strong>new password</strong> (minimum 8 characters)</li>
          <li>Click <strong>&quot;Update Password&quot;</strong></li>
          <li>The change takes effect immediately — use the new password next time you log in</li>
        </ol>
      </section>

      {/* Security Tips */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
        <Lightbulb className="h-4 w-4 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p><strong>Security Tips:</strong></p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Use a <strong>strong, unique password</strong> with at least 8 characters, mixing letters, numbers, and symbols</li>
            <li>Don&apos;t reuse passwords from other websites</li>
            <li>Consider using a <strong>password manager</strong> to generate and store secure passwords</li>
            <li>If you suspect unauthorized access, change your password immediately</li>
          </ul>
        </div>
      </div>

      {/* Sign Out */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Signing Out</h3>
        <p className="text-sm text-muted-foreground">
          To sign out of your account, click <strong>&quot;Sign Out&quot;</strong> at the very bottom of the sidebar. This clears your session and redirects you to the login page.
        </p>
        <ul className="space-y-2 text-sm ml-2">
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Always sign out when using a shared or public computer</span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
            <span>Your session expires automatically if you close the browser</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
