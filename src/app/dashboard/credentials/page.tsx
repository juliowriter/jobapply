"use client";

import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";

interface CredentialStatus {
  claude: boolean;
  jsearch: boolean;
}

export default function CredentialsPage() {
  const [status, setStatus] = useState<CredentialStatus | null>(null);

  useEffect(() => {
    apiFetch<CredentialStatus>("/api/credentials")
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  const apis = [
    {
      name: "Claude API",
      desc: "Used for resume and cover letter generation",
      configured: status?.claude,
      required: true,
      envVar: "CLAUDE_API_KEY",
    },
    {
      name: "JSearch (RapidAPI)",
      desc: "Job search aggregator (Indeed, LinkedIn, ZipRecruiter, Glassdoor)",
      configured: status?.jsearch,
      required: true,
      envVar: "JSEARCH_API_KEY",
    },
  ];

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Credentials</h1>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            API Keys
          </CardTitle>
          <CardDescription>
            API keys are configured in the server <code className="bg-muted px-1 rounded">.env</code> file for security.
            After updating .env, restart the app with <code className="bg-muted px-1 rounded">pm2 restart jobapply</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {apis.map((api) => (
            <div key={api.envVar} className="flex items-center justify-between p-3 border rounded-md">
              <div>
                <p className="font-medium">{api.name}</p>
                <p className="text-sm text-muted-foreground">{api.desc}</p>
                <p className="text-xs text-muted-foreground mt-0.5 font-mono">{api.envVar}</p>
              </div>
              {status ? (
                <Badge variant={api.configured ? "success" : api.required ? "destructive" : "secondary"}>
                  {api.configured ? "Configured" : api.required ? "Not Set" : "Optional"}
                </Badge>
              ) : (
                <Badge variant="secondary">Loading...</Badge>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Free Sources (No Keys Needed)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {["Remotive", "We Work Remotely", "Craigslist"].map((name) => (
            <div key={name} className="flex items-center justify-between p-3 border rounded-md">
              <p className="font-medium">{name}</p>
              <Badge variant="success">Ready</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
