"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Gift,
  Copy,
  Check,
  Users,
  Coins,
  Share2,
} from "lucide-react";

interface Referral {
  name: string;
  createdAt: string;
  creditsEarned: number;
}

interface ReferralData {
  referralCode: string;
  referralLink: string;
  totalReferred: number;
  totalCreditsEarned: number;
  referrals: Referral[];
}

const SHARE_MESSAGE =
  "I'm using Tayon JobApply to supercharge my job search with AI. Sign up with my link and we both get 50 free credits!";

export default function ReferralsPage() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/referrals")
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {});
  }, []);

  function copyLink() {
    if (!data) return;
    navigator.clipboard.writeText(data.referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function shareUrl(platform: string) {
    if (!data) return;
    const link = encodeURIComponent(data.referralLink);
    const text = encodeURIComponent(SHARE_MESSAGE);
    const fullText = encodeURIComponent(`${SHARE_MESSAGE} ${data.referralLink}`);

    const urls: Record<string, string> = {
      whatsapp: `https://wa.me/?text=${fullText}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${link}&quote=${text}`,
      x: `https://x.com/intent/tweet?text=${text}&url=${link}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${link}`,
      reddit: `https://reddit.com/submit?url=${link}&title=${encodeURIComponent("AI Job Search Assistant - 50 Free Credits")}`,
      sms: `sms:?body=${fullText}`,
      email: `mailto:?subject=${encodeURIComponent("Try Tayon JobApply - We both get 50 free credits!")}&body=${fullText}`,
    };

    const url = urls[platform];
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!data) {
    return (
      <div className="max-w-4xl space-y-6">
        <h1 className="text-2xl md:text-3xl font-bold">Refer & Earn</h1>
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            Loading...
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Refer & Earn</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-2 border-primary/20 bg-primary/5">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 rounded-full bg-primary/10">
              <Users className="h-7 w-7 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Friends Referred</p>
              <p className="text-3xl font-bold">{data.totalReferred}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-2 border-primary/20 bg-primary/5">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 rounded-full bg-primary/10">
              <Coins className="h-7 w-7 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Credits Earned</p>
              <p className="text-3xl font-bold">{data.totalCreditsEarned}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* How it works */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            How It Works
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="text-center p-4">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                1
              </div>
              <p className="font-medium text-sm">Share Your Link</p>
              <p className="text-xs text-muted-foreground mt-1">
                Send your unique referral link to friends
              </p>
            </div>
            <div className="text-center p-4">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                2
              </div>
              <p className="font-medium text-sm">Friend Signs Up</p>
              <p className="text-xs text-muted-foreground mt-1">
                They create a free account using your link
              </p>
            </div>
            <div className="text-center p-4">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                3
              </div>
              <p className="font-medium text-sm">You Both Earn</p>
              <p className="text-xs text-muted-foreground mt-1">
                You get 50 credits, they get 50 credits
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Share section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Share2 className="h-5 w-5 text-primary" />
            Share Your Link
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Copy link */}
          <div className="flex gap-2">
            <div className="flex-1 flex items-center rounded-md border bg-muted/50 px-3 py-2 text-sm truncate">
              {data.referralLink}
            </div>
            <Button onClick={copyLink} variant="outline" className="shrink-0">
              {copied ? (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1" />
                  Copy
                </>
              )}
            </Button>
          </div>

          {/* Social share buttons */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("whatsapp")}
              className="text-green-600 hover:text-green-700 hover:bg-green-50"
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              WhatsApp
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("facebook")}
              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              Facebook
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("x")}
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
              X
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("linkedin")}
              className="text-blue-700 hover:text-blue-800 hover:bg-blue-50"
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
              </svg>
              LinkedIn
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("reddit")}
              className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
              </svg>
              Reddit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("sms")}
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/>
              </svg>
              SMS
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => shareUrl("email")}
            >
              <svg className="h-4 w-4 mr-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="16" x="2" y="4" rx="2"/>
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
              </svg>
              Email
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Referred users */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Referred Friends</CardTitle>
        </CardHeader>
        <CardContent>
          {data.referrals.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No referrals yet. Share your link to get started!</p>
              <p className="text-xs mt-1">You and your friend each get 50 free credits.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {data.referrals.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-md bg-muted/30 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-xs">
                      {r.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{r.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Joined {new Date(r.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Badge variant="success" className="shrink-0">
                    +{r.creditsEarned} credits
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
