"use client";

import { fetchOrAlert } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Save, Trash2, X } from "lucide-react";

interface Plan {
  id: number;
  name: string;
  credits: number;
  priceCents: number;
  isActive: boolean;
  sortOrder: number;
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", credits: "", price: "", sortOrder: "" });

  useEffect(() => {
    fetchPlans();
  }, []);

  async function fetchPlans() {
    const res = await fetch("/api/admin/plans");
    if (res.ok) setPlans(await res.json());
  }

  async function savePlan() {
    const body = {
      name: form.name,
      credits: parseInt(form.credits),
      priceCents: Math.round(parseFloat(form.price) * 100),
      sortOrder: parseInt(form.sortOrder) || 0,
    };

    if (editingId) {
      await fetchOrAlert(`/api/admin/plans/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      await fetchOrAlert("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }

    resetForm();
    fetchPlans();
  }

  function editPlan(plan: Plan) {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      credits: String(plan.credits),
      price: (plan.priceCents / 100).toFixed(2),
      sortOrder: String(plan.sortOrder),
    });
    setShowForm(true);
  }

  async function toggleActive(plan: Plan) {
    await fetchOrAlert(`/api/admin/plans/${plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !plan.isActive }),
    });
    fetchPlans();
  }

  async function deletePlan(id: number) {
    if (!window.confirm("Deactivate this plan?")) return;
    await fetchOrAlert(`/api/admin/plans/${id}`, { method: "DELETE" });
    fetchPlans();
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ name: "", credits: "", price: "", sortOrder: "" });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl font-bold">Credit Plans</h1>
        <Button size="sm" onClick={() => { setShowForm(true); setEditingId(null); }}>
          <Plus className="h-4 w-4 mr-1" />
          New Plan
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? "Edit Plan" : "New Plan"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Name</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Job Hunter" />
              </div>
              <div>
                <label className="text-sm font-medium">Credits</label>
                <Input type="number" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} placeholder="300" />
              </div>
              <div>
                <label className="text-sm font-medium">Price (USD)</label>
                <Input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="25.00" />
              </div>
              <div>
                <label className="text-sm font-medium">Sort Order</label>
                <Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} placeholder="1" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={savePlan}>
                <Save className="h-4 w-4 mr-1" />
                {editingId ? "Update" : "Create"}
              </Button>
              <Button variant="outline" onClick={resetForm}>
                <X className="h-4 w-4 mr-1" />
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {plans.map((plan) => (
          <Card key={plan.id}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{plan.name}</span>
                  <Badge variant={plan.isActive ? "success" : "secondary"}>
                    {plan.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {plan.credits} credits — ${(plan.priceCents / 100).toFixed(2)} — Order: {plan.sortOrder}
                </p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => editPlan(plan)}>Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => toggleActive(plan)}>
                  {plan.isActive ? "Pause" : "Activate"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => deletePlan(plan.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
