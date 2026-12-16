"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Save } from "lucide-react";

export default function AccountPage() {
  const [email, setEmail] = useState("");
  const [originalEmail, setOriginalEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/account")
      .then((r) => r.json())
      .then((data) => {
        setEmail(data.email);
        setOriginalEmail(data.email);
      });
  }, []);

  async function saveEmail() {
    if (!email || email === originalEmail || !emailPassword) return;
    setSaving(true);
    setMessage(null);

    const res = await fetch("/api/account", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, currentPassword: emailPassword }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.needsVerification) {
      // Signed out; confirm the new address to sign back in
      window.location.href = `/verify?email=${encodeURIComponent(data.email || email)}`;
      return;
    }
    if (res.ok) {
      setOriginalEmail(email);
      setEmailPassword("");
      setMessage({ type: "success", text: "Login email updated" });
    } else {
      setMessage({ type: "error", text: data.error });
    }
    setSaving(false);
  }

  async function savePassword() {
    if (!currentPassword || !newPassword) return;
    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "New passwords don't match" });
      return;
    }
    setSaving(true);
    setMessage(null);

    const res = await fetch("/api/account", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage({ type: "success", text: "Password updated" });
    } else {
      setMessage({ type: "error", text: data.error });
    }
    setSaving(false);
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Account Settings</h1>

      {message && (
        <div className={`p-3 rounded-md text-sm ${
          message.type === "error"
            ? "bg-red-50 border border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200"
            : "bg-green-50 border border-green-200 text-green-800 dark:bg-green-950 dark:border-green-800 dark:text-green-200"
        }`}>
          {message.text}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Login Email</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <label className="text-sm font-medium">Email Address</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              This is the email you use to sign in. It is separate from the contact email on your profile.
              Changing it signs you out until you confirm the new address with a code we email you.
            </p>
          </div>
          {email !== originalEmail && (
            <div>
              <label className="text-sm font-medium">Current Password</label>
              <Input
                type="password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
              />
            </div>
          )}
          <Button onClick={saveEmail} disabled={saving || email === originalEmail || !emailPassword}>
            <Save className="h-4 w-4 mr-1" />
            {saving ? "Saving..." : "Update Email"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <label className="text-sm font-medium">Current Password</label>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium">New Password</label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Confirm New Password</label>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <Button onClick={savePassword} disabled={saving || !currentPassword || !newPassword}>
            <Save className="h-4 w-4 mr-1" />
            {saving ? "Saving..." : "Update Password"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
