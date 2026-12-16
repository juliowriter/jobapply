"use client";

import { fetchOrAlert } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Coins, Shield, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, Clock, Ban, Trash2, ShieldCheck, Eye } from "lucide-react";

interface User {
  id: number;
  name: string;
  email: string;
  credits: number;
  isAdmin: boolean;
  emailVerified: boolean;
  blockedAt: string | null;
  createdAt: string;
  referralBonusTotal: number;
  referralCount: number;
  fraudFlagCount: number;
  pendingCredits: number;
}

interface Transaction {
  id: number;
  amount: number;
  type: string;
  description: string;
  balanceAfter: number;
  pendingUntil: string | null;
  createdAt: string;
}

interface FraudFlag {
  id: number;
  flagType: string;
  details: string;
  matchedUserId: number | null;
  resolved: boolean;
  createdAt: string;
}

interface SignupSignal {
  ipAddress: string | null;
  userAgent: string | null;
  screenResolution: string | null;
  timezone: string | null;
  language: string | null;
  platform: string | null;
}

interface AccountScore {
  total: number;
  details: Record<string, number>;
}

interface UserDetail {
  blockedAt: string | null;
  blockReason: string | null;
  transactions: Transaction[];
  fraudFlags: FraudFlag[];
  signupSignals: SignupSignal | null;
  accountScore: AccountScore;
}

type FilterType = "all" | "flagged" | "unverified" | "pending" | "blocked";

export default function AdminUsersPage() {
  const searchParams = useSearchParams();
  const [usersList, setUsersList] = useState<User[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [userDetail, setUserDetail] = useState<UserDetail | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>((searchParams.get("filter") as FilterType) || "all");

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    const res = await fetch("/api/admin/users");
    if (res.ok) setUsersList(await res.json());
  }

  async function expandUser(userId: number) {
    if (expandedId === userId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(userId);
    setAdjustAmount("");
    setAdjustReason("");
    setBlockReason("");
    setUserDetail(null);
    const res = await fetch(`/api/admin/users/${userId}`);
    if (res.ok) {
      const data = await res.json();
      setUserDetail({
        blockedAt: data.blockedAt || null,
        blockReason: data.blockReason || null,
        transactions: data.transactions || [],
        fraudFlags: data.fraudFlags || [],
        signupSignals: data.signupSignals || null,
        accountScore: data.accountScore || { total: 0, details: {} },
      });
    }
  }

  async function adjustCredits(userId: number) {
    const amount = parseInt(adjustAmount);
    if (!amount || isNaN(amount)) return;

    await fetchOrAlert(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creditAdjustment: amount,
        reason: adjustReason || "Admin adjustment",
      }),
    });

    setAdjustAmount("");
    setAdjustReason("");
    fetchUsers();
    expandUser(userId);
  }

  async function toggleAdmin(userId: number, currentlyAdmin: boolean) {
    if (!window.confirm(`${currentlyAdmin ? "Remove" : "Grant"} admin access?`)) return;
    await fetchOrAlert(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin: !currentlyAdmin }),
    });
    fetchUsers();
  }

  async function resolveFlag(userId: number, flagId: number) {
    await fetchOrAlert(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolveFlagId: flagId }),
    });
    expandUser(userId);
    fetchUsers();
  }

  async function handleBlock(userId: number) {
    if (!blockReason.trim()) return;
    await fetchOrAlert(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ block: true, blockReason: blockReason.trim() }),
    });
    setBlockReason("");
    fetchUsers();
    expandUser(userId);
  }

  async function handleUnblock(userId: number) {
    if (!window.confirm("Unblock this user?")) return;
    await fetchOrAlert(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ block: false }),
    });
    fetchUsers();
    expandUser(userId);
  }

  async function handleVerifyEmail(userId: number) {
    if (!window.confirm("Manually verify this user's email? This will also grant their signup bonus credits.")) return;
    await fetchOrAlert(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verifyEmail: true }),
    });
    fetchUsers();
    expandUser(userId);
  }

  async function handleDeleteUser(user: User) {
    if (!window.confirm(`Permanently delete ${user.name} (${user.email}) and ALL their data? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setExpandedId(null);
      fetchUsers();
    } else {
      const data = await res.json();
      alert(data.error || "Failed to delete user");
    }
  }

  async function handleImpersonate(user: User) {
    if (!window.confirm(`View the app as ${user.name} (${user.email})?`)) return;
    const res = await fetch(`/api/admin/users/${user.id}/impersonate`, { method: "POST" });
    if (res.ok) {
      window.location.href = "/dashboard";
    } else {
      const data = await res.json();
      alert(data.error || "Failed to impersonate user");
    }
  }

  let filtered = search
    ? usersList.filter((u) =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())
      )
    : usersList;

  if (filter === "flagged") filtered = filtered.filter((u) => u.fraudFlagCount > 0);
  if (filter === "unverified") filtered = filtered.filter((u) => !u.emailVerified);
  if (filter === "pending") filtered = filtered.filter((u) => u.pendingCredits > 0);
  if (filter === "blocked") filtered = filtered.filter((u) => u.blockedAt !== null);

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">User Management</h1>

      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <div className="flex gap-1.5 flex-wrap">
          {(["all", "flagged", "unverified", "blocked", "pending"] as FilterType[]).map((f) => (
            <Button
              key={f}
              variant={filter === f ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "All" : f === "flagged" ? "Flagged" : f === "unverified" ? "Unverified" : f === "blocked" ? "Blocked" : "Pending Cr."}
              {f === "flagged" && (
                <span className="ml-1">({usersList.filter((u) => u.fraudFlagCount > 0).length})</span>
              )}
              {f === "blocked" && (
                <span className="ml-1">({usersList.filter((u) => u.blockedAt !== null).length})</span>
              )}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((user) => (
          <Card key={user.id} className={user.fraudFlagCount > 0 ? "border-yellow-300" : user.blockedAt ? "border-red-300" : ""}>
            <CardContent className="p-4">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => expandUser(user.id)}
              >
                <div className="flex items-center gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{user.name}</span>
                      {user.isAdmin && (
                        <Badge variant="success">
                          <Shield className="h-3 w-3 mr-1" />
                          Admin
                        </Badge>
                      )}
                      {user.blockedAt && (
                        <Badge variant="destructive">
                          <Ban className="h-3 w-3 mr-1" />
                          Blocked
                        </Badge>
                      )}
                      {!user.emailVerified && (
                        <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                          Unverified
                        </Badge>
                      )}
                      {user.fraudFlagCount > 0 && (
                        <Badge variant="destructive">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          {user.fraudFlagCount} flag{user.fraudFlagCount !== 1 ? "s" : ""}
                        </Badge>
                      )}
                      {user.pendingCredits > 0 && (
                        <Badge variant="outline" className="text-orange-600 border-orange-300">
                          <Clock className="h-3 w-3 mr-1" />
                          {user.pendingCredits} pending
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{user.email}</p>
                    {user.referralCount > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Referrals: {user.referralCount} ({user.referralBonusTotal} cr earned)
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {!user.isAdmin && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleImpersonate(user);
                      }}
                      className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      title={`View as ${user.name}`}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  )}
                  <div className="text-right">
                    <div className="flex items-center gap-1 font-medium">
                      <Coins className="h-4 w-4" />
                      {user.credits}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  {expandedId === user.id ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </div>
              </div>

              {expandedId === user.id && userDetail && (
                <div className="mt-4 pt-4 border-t space-y-4">
                  {/* Account Score */}
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">Account Score:</span>
                    <Badge variant={userDetail.accountScore.total >= 50 ? "success" : userDetail.accountScore.total >= 30 ? "outline" : "destructive"}>
                      {userDetail.accountScore.total}/100
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      ({Object.entries(userDetail.accountScore.details)
                        .filter(([, v]) => v > 0)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(", ")})
                    </span>
                  </div>

                  {/* Signup Signals */}
                  {userDetail.signupSignals && (
                    <div className="text-xs space-y-1 p-2 bg-muted/30 rounded">
                      <p className="font-medium text-sm mb-1">Signup Signals</p>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-1">
                        {userDetail.signupSignals.ipAddress && <span>IP: {userDetail.signupSignals.ipAddress}</span>}
                        {userDetail.signupSignals.platform && <span>Platform: {userDetail.signupSignals.platform}</span>}
                        {userDetail.signupSignals.screenResolution && <span>Screen: {userDetail.signupSignals.screenResolution}</span>}
                        {userDetail.signupSignals.timezone && <span>TZ: {userDetail.signupSignals.timezone}</span>}
                        {userDetail.signupSignals.language && <span>Lang: {userDetail.signupSignals.language}</span>}
                      </div>
                    </div>
                  )}

                  {/* Fraud Flags */}
                  {userDetail.fraudFlags.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-2 text-yellow-700">Fraud Flags</p>
                      <div className="space-y-1">
                        {userDetail.fraudFlags.map((flag) => (
                          <div key={flag.id} className="flex items-center justify-between p-2 rounded text-xs bg-yellow-50 border border-yellow-200">
                            <div>
                              <Badge variant="outline" className="text-xs mr-2">{flag.flagType.replace(/_/g, " ")}</Badge>
                              <span>{flag.details}</span>
                              {flag.matchedUserId && <span className="text-muted-foreground ml-1">(user #{flag.matchedUserId})</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground">{new Date(flag.createdAt).toLocaleDateString()}</span>
                              {!flag.resolved ? (
                                <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => resolveFlag(user.id, flag.id)}>
                                  Resolve
                                </Button>
                              ) : (
                                <CheckCircle2 className="h-4 w-4 text-green-600" />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Verify Email (if unverified) */}
                  {!user.emailVerified && (
                    <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded">
                      <span className="text-sm">Email not verified</span>
                      <Button size="sm" variant="outline" onClick={() => handleVerifyEmail(user.id)}>
                        <ShieldCheck className="h-3 w-3 mr-1" />
                        Verify Email
                      </Button>
                    </div>
                  )}

                  {/* Block / Unblock */}
                  <div className="p-3 bg-muted/30 rounded space-y-2">
                    <p className="text-sm font-medium">Account Status</p>
                    {userDetail.blockedAt ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm text-red-700">
                          <Ban className="h-4 w-4" />
                          Blocked since {new Date(userDetail.blockedAt).toLocaleDateString()}
                          {userDetail.blockReason && (
                            <span className="text-muted-foreground">— {userDetail.blockReason}</span>
                          )}
                        </div>
                        <Button size="sm" variant="outline" onClick={() => handleUnblock(user.id)}>
                          Unblock User
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Input
                          placeholder="Block reason..."
                          value={blockReason}
                          onChange={(e) => setBlockReason(e.target.value)}
                          className="flex-1"
                        />
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleBlock(user.id)}
                          disabled={!blockReason.trim()}
                        >
                          <Ban className="h-3 w-3 mr-1" />
                          Block User
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Credit Adjustment */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      type="number"
                      placeholder="Amount (+/-)"
                      value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      className="w-32"
                    />
                    <Input
                      placeholder="Reason"
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      className="flex-1"
                    />
                    <Button size="sm" onClick={() => adjustCredits(user.id)}>
                      Adjust Credits
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleAdmin(user.id, user.isAdmin)}
                    >
                      {user.isAdmin ? "Remove Admin" : "Make Admin"}
                    </Button>
                  </div>

                  {/* Transaction History */}
                  <div>
                    <p className="text-sm font-medium mb-2">Recent Transactions</p>
                    {userDetail.transactions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No transactions.</p>
                    ) : (
                      <div className="space-y-1 max-h-60 overflow-y-auto">
                        {userDetail.transactions.slice(0, 20).map((tx) => (
                          <div
                            key={tx.id}
                            className="flex items-center justify-between p-2 rounded text-xs bg-muted/30"
                          >
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {tx.type.replace(/_/g, " ")}
                              </Badge>
                              <span className="truncate max-w-[200px]">{tx.description}</span>
                              {tx.pendingUntil && new Date(tx.pendingUntil) > new Date() && (
                                <Badge variant="outline" className="text-xs text-orange-600">pending</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className={tx.amount > 0 ? "text-green-600" : "text-red-500"}>
                                {tx.amount > 0 ? "+" : ""}{tx.amount}
                              </span>
                              <span className="text-muted-foreground">
                                bal: {tx.balanceAfter}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Delete User */}
                  {!user.isAdmin && (
                    <div className="pt-3 border-t">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteUser(user)}
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete User
                      </Button>
                      <span className="text-xs text-muted-foreground ml-2">
                        Permanently removes all user data
                      </span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
