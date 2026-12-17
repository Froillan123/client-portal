import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatCents, formatDate } from "@/lib/utils";
import type { Invoice, OverviewStats, Reminder } from "@/types";

export function OverviewPage() {
  const { user, refreshContext } = useAuth();
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyMessage, setVerifyMessage] = useState("");

  const pendingVerifyToken = sessionStorage.getItem("pending_verify_token");

  useEffect(() => {
    Promise.all([
      apiFetch<OverviewStats>("/workspaces/overview"),
      apiFetch<Invoice[]>("/invoices"),
      apiFetch<Reminder[]>("/reminders"),
    ])
      .then(([s, inv, rem]) => {
        setStats(s);
        setInvoices(inv.slice(0, 5));
        setReminders(rem.filter((r) => r.status === "pending").slice(0, 5));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleVerifyEmail = async () => {
    if (!pendingVerifyToken) return;
    await apiFetch("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token: pendingVerifyToken }),
    });
    sessionStorage.removeItem("pending_verify_token");
    setVerifyMessage("Email verified.");
    await refreshContext();
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading overview...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">Workspace billing and reminder activity.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/clients">New client</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/invoices">New invoice</Link>
          </Button>
        </div>
      </div>

      {user && !user.email_verified && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border border-border bg-muted/40 px-4 py-3 text-sm">
          <span>Your email address is unverified.</span>
          {pendingVerifyToken ? (
            <Button size="sm" variant="outline" onClick={handleVerifyEmail}>
              Verify now (dev token)
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Check Settings to manage verification.</span>
          )}
        </div>
      )}
      {verifyMessage && (
        <div className="border border-border px-4 py-2 text-sm">{verifyMessage}</div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-border">
        <div className="border-r border-b border-border p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Clients</div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">{stats?.total_clients ?? 0}</div>
        </div>
        <div className="border-r border-b border-border p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Outstanding</div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {formatCents(stats?.outstanding_cents ?? 0)}
          </div>
        </div>
        <div className="border-r border-b border-border p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Collected</div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {formatCents(stats?.paid_cents ?? 0)}
          </div>
        </div>
        <div className="border-r border-b border-border p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Pending Reminders</div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">{stats?.pending_reminders ?? 0}</div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider">Recent Invoices</h2>
          <Link to="/invoices" className="text-xs text-muted-foreground hover:text-foreground underline">
            View all
          </Link>
        </div>
        {invoices.length === 0 ? (
          <div className="border border-border p-8 text-center text-sm text-muted-foreground">
            No invoices yet. Create your first invoice to track payments.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.number}</TableCell>
                  <TableCell>{inv.client_name || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={inv.status === "overdue" ? "destructive" : inv.status === "paid" ? "default" : "outline"}>
                      {inv.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(inv.due_date)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCents(inv.total_cents, inv.currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider">Upcoming Reminders</h2>
          <Link to="/reminders" className="text-xs text-muted-foreground hover:text-foreground underline">
            Manage rules
          </Link>
        </div>
        {reminders.length === 0 ? (
          <div className="border border-border p-8 text-center text-sm text-muted-foreground">
            No pending reminders scheduled.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Scheduled</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reminders.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.invoice_number || "—"}</TableCell>
                  <TableCell>{r.client_name || "—"}</TableCell>
                  <TableCell className="uppercase text-xs">{r.channel}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(r.scheduled_for)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
