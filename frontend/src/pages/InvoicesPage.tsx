import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, ApiError } from "@/lib/api";
import { formatCents, formatDate } from "@/lib/utils";
import type { Client, Invoice } from "@/types";

interface LineItemDraft {
  description: string;
  quantity: number;
  unitPriceDollars: string;
}

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const [clientId, setClientId] = useState("");
  const [number, setNumber] = useState("INV-1004");
  const [status, setStatus] = useState<Invoice["status"]>("sent");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [items, setItems] = useState<LineItemDraft[]>([
    { description: "Retainer Services", quantity: 1, unitPriceDollars: "1500" },
  ]);
  const [remindBefore, setRemindBefore] = useState(true);
  const [remindOnDue, setRemindOnDue] = useState(true);
  const [remindOverdue, setRemindOverdue] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [inv, cls] = await Promise.all([
        apiFetch<Invoice[]>("/invoices"),
        apiFetch<Client[]>("/clients"),
      ]);
      setInvoices(inv);
      setClients(cls);
      if (cls.length > 0 && !clientId) setClientId(cls[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const rules = [];
    if (remindBefore) rules.push({ rule_offset_days: -3, channel: "email" });
    if (remindOnDue) rules.push({ rule_offset_days: 0, channel: "email" });
    if (remindOverdue) rules.push({ rule_offset_days: 3, repeat_every_days: 3, channel: "email" });

    try {
      await apiFetch<Invoice>("/invoices", {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          number,
          status,
          currency: "USD",
          issue_date: new Date().toISOString(),
          due_date: new Date(`${dueDate}T12:00:00Z`).toISOString(),
          items: items.map((it) => ({
            description: it.description,
            quantity: Number(it.quantity) || 1,
            unit_price_cents: Math.round((parseFloat(it.unitPriceDollars) || 0) * 100),
          })),
          reminder_rules: rules,
        }),
      });
      setOpen(false);
      setNumber(`INV-${Math.floor(1005 + Math.random() * 900)}`);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setError(`${err.detail} Visit Billing to upgrade.`);
      } else {
        setError(err instanceof ApiError ? err.detail : "Failed to create invoice");
      }
    }
  };

  const updateStatus = async (inv: Invoice, nextStatus: Invoice["status"]) => {
    await apiFetch<Invoice>(`/invoices/${inv.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadData();
  };

  const deleteInvoice = async (id: string) => {
    await apiFetch(`/invoices/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Invoices</h1>
          <p className="text-sm text-muted-foreground">Create invoices with line items and automated reminders.</p>
        </div>

        <Dialog open={open} onOpenChange={(v) => { setOpen(v); setError(""); }}>
          <DialogTrigger asChild>
            <Button size="sm" disabled={clients.length === 0}>
              <Plus className="h-4 w-4" /> New invoice
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Invoice</DialogTitle>
              <DialogDescription>Add line items and configure automated reminder rules.</DialogDescription>
            </DialogHeader>
            {error && (
              <div className="border border-destructive px-3 py-2 text-xs text-destructive">
                {error}{" "}
                {error.includes("Billing") && (
                  <Link to="/billing" className="underline font-medium">
                    Go to Billing
                  </Link>
                )}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Client</label>
                  <Select value={clientId} onValueChange={setClientId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Invoice #</label>
                  <Input required value={number} onChange={(e) => setNumber(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Due Date</label>
                  <Input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Initial Status</label>
                  <Select value={status} onValueChange={(v) => setStatus(v as Invoice["status"])}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="sent">Sent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Line Items</label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setItems([...items, { description: "", quantity: 1, unitPriceDollars: "100" }])}
                  >
                    + Line
                  </Button>
                </div>
                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      className="col-span-6"
                      placeholder="Description"
                      required
                      value={item.description}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].description = e.target.value;
                        setItems(next);
                      }}
                    />
                    <Input
                      className="col-span-2"
                      type="number"
                      min={1}
                      required
                      value={item.quantity}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].quantity = Number(e.target.value);
                        setItems(next);
                      }}
                    />
                    <Input
                      className="col-span-3"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={item.unitPriceDollars}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].unitPriceDollars = e.target.value;
                        setItems(next);
                      }}
                    />
                    <button
                      type="button"
                      className="col-span-1 text-muted-foreground hover:text-destructive flex justify-center"
                      disabled={items.length === 1}
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="border border-border p-3 space-y-2">
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Automated Reminders</div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={remindBefore} onChange={(e) => setRemindBefore(e.target.checked)} />
                  3 days before due date (Email)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={remindOnDue} onChange={(e) => setRemindOnDue(e.target.checked)} />
                  On due date (Email)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={remindOverdue} onChange={(e) => setRemindOverdue(e.target.checked)} />
                  Every 3 days after overdue (Email)
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit">Create invoice</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground">Loading invoices...</div>
      ) : invoices.length === 0 ? (
        <div className="border border-border p-8 text-center text-sm text-muted-foreground">
          No invoices yet. Create one to start tracking payments.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Due</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Actions</TableHead>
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
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1.5">
                    {inv.status !== "paid" && (
                      <Button size="sm" variant="outline" onClick={() => updateStatus(inv, "paid")}>
                        Mark paid
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => deleteInvoice(inv.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
