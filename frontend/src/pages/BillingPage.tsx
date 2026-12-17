import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { formatCents, formatDate } from "@/lib/utils";
import type { BillingReceipt, Subscription } from "@/types";

const PLANS = [
  {
    id: "starter" as const,
    name: "Starter",
    price: "$0/mo",
    limits: "Up to 3 clients • 5 invoices/mo",
    features: ["Email reminder stubs", "1 workspace"],
  },
  {
    id: "pro" as const,
    name: "Pro",
    price: "$29/mo",
    limits: "Up to 50 clients • 200 invoices/mo",
    features: ["Email + SMS + WhatsApp stubs", "Team invites & roles"],
  },
  {
    id: "agency" as const,
    name: "Agency",
    price: "$79/mo",
    limits: "Unlimited clients • Unlimited invoices",
    features: ["Priority queue worker", "Stripe / LemonSqueezy hooks"],
  },
];

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">
          {used} / {limit ?? "Unlimited"}
        </span>
      </div>
      <div className="h-2 w-full border border-border bg-muted">
        <div
          className="h-full bg-primary transition-all"
          style={{ width: limit ? `${pct}%` : "15%" }}
        />
      </div>
    </div>
  );
}

export function BillingPage() {
  const [sub, setSub] = useState<Subscription | null>(null);
  const [receipts, setReceipts] = useState<BillingReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState("");

  const loadBilling = async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([
        apiFetch<Subscription>("/billing/subscription"),
        apiFetch<BillingReceipt[]>("/billing/receipts"),
      ]);
      setSub(s);
      setReceipts(r);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBilling();
  }, []);

  const changePlan = async (plan: "starter" | "pro" | "agency") => {
    setUpdating(plan);
    try {
      await apiFetch<Subscription>("/billing/change-plan", {
        method: "POST",
        body: JSON.stringify({ plan, provider: "manual" }),
      });
      await loadBilling();
    } finally {
      setUpdating("");
    }
  };

  if (loading) return <div className="text-sm text-muted-foreground">Loading billing...</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Billing</h1>
        <p className="text-sm text-muted-foreground">Subscription tier, usage limits, and payment receipts.</p>
      </div>

      {sub && (
        <div className="border border-border p-5 space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Current Plan</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-lg font-semibold capitalize">{sub.plan}</span>
                <Badge variant="default">{sub.status}</Badge>
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              Period ends {formatDate(sub.current_period_end)}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <UsageMeter label="Clients" used={sub.client_count} limit={sub.client_limit} />
            <UsageMeter label="Invoices (This Month)" used={sub.monthly_invoice_count} limit={sub.monthly_invoice_limit} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 border-t border-l border-border">
        {PLANS.map((plan) => {
          const isCurrent = sub?.plan === plan.id;
          return (
            <div key={plan.id} className="border-r border-b border-border p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold uppercase tracking-wider">{plan.name}</span>
                  {isCurrent && <Badge>Active</Badge>}
                </div>
                <div className="text-2xl font-semibold tabular-nums">{plan.price}</div>
                <div className="text-xs text-muted-foreground">{plan.limits}</div>
                <ul className="pt-2 space-y-1 text-xs text-muted-foreground">
                  {plan.features.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </div>
              <Button
                variant={isCurrent ? "outline" : "default"}
                disabled={isCurrent || updating === plan.id}
                onClick={() => changePlan(plan.id)}
                className="w-full"
              >
                {isCurrent ? "Current plan" : updating === plan.id ? "Updating..." : `Switch to ${plan.name}`}
              </Button>
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider">Invoices &amp; Receipts</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Receipt</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {receipts.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs">{r.id}</TableCell>
                <TableCell className="capitalize">{r.plan}</TableCell>
                <TableCell className="text-muted-foreground">{formatDate(r.date)}</TableCell>
                <TableCell>
                  <Badge variant="outline">{r.status}</Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatCents(r.amount_cents, r.currency)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
