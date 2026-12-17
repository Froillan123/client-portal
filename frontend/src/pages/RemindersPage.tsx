import React, { useEffect, useState } from "react";
import { Play, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Invoice, Reminder } from "@/types";

const PRESET_RULES = [
  { key: "-3_once", label: "3 days before due", offset: -3, repeat: null },
  { key: "0_once", label: "On due date", offset: 0, repeat: null },
  { key: "3_once", label: "3 days after overdue", offset: 3, repeat: null },
  { key: "3_repeat", label: "Every 3 days after overdue", offset: 3, repeat: 3 },
];

export function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [invoiceId, setInvoiceId] = useState("");
  const [ruleKey, setRuleKey] = useState("-3_once");
  const [channel, setChannel] = useState<Reminder["channel"]>("email");
  const [workerResult, setWorkerResult] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rems, invs] = await Promise.all([
        apiFetch<Reminder[]>("/reminders"),
        apiFetch<Invoice[]>("/invoices"),
      ]);
      setReminders(rems);
      const openInvs = invs.filter((i) => i.status !== "paid");
      setInvoices(openInvs);
      if (openInvs.length > 0 && !invoiceId) setInvoiceId(openInvs[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const preset = PRESET_RULES.find((r) => r.key === ruleKey) || PRESET_RULES[0];
    await apiFetch<Reminder>("/reminders", {
      method: "POST",
      body: JSON.stringify({
        invoice_id: invoiceId,
        rule_offset_days: preset.offset,
        repeat_every_days: preset.repeat,
        channel,
      }),
    });
    await loadData();
  };

  const handleProcessDue = async () => {
    const res = await apiFetch<{ processed: number }>("/reminders/process-due", { method: "POST" });
    setWorkerResult(`Processed ${res.processed} due reminder(s).`);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/reminders/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Reminders</h1>
          <p className="text-sm text-muted-foreground">Schedule automated follow-ups across Email, SMS, or WhatsApp.</p>
        </div>
        <Button size="sm" variant="outline" onClick={handleProcessDue}>
          <Play className="h-3.5 w-3.5" /> Run due worker
        </Button>
      </div>

      {workerResult && (
        <div className="border border-border px-4 py-2 text-sm">{workerResult}</div>
      )}

      <form onSubmit={handleCreate} className="border border-border p-4 space-y-4">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Rule Builder</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Select value={invoiceId} onValueChange={setInvoiceId} disabled={invoices.length === 0}>
            <SelectTrigger>
              <SelectValue placeholder="Select unpaid invoice" />
            </SelectTrigger>
            <SelectContent>
              {invoices.map((inv) => (
                <SelectItem key={inv.id} value={inv.id}>
                  {inv.number} — {inv.client_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={ruleKey} onValueChange={setRuleKey}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRESET_RULES.map((r) => (
                <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={channel} onValueChange={(v) => setChannel(v as Reminder["channel"])}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="email">Email (stub)</SelectItem>
              <SelectItem value="sms">SMS (stub)</SelectItem>
              <SelectItem value="whatsapp">WhatsApp (stub)</SelectItem>
            </SelectContent>
          </Select>

          <Button type="submit" disabled={!invoiceId}>
            <Plus className="h-4 w-4" /> Add rule
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="text-sm text-muted-foreground">Loading reminders...</div>
      ) : reminders.length === 0 ? (
        <div className="border border-border p-8 text-center text-sm text-muted-foreground">
          No reminders scheduled yet.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Rule</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Scheduled</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reminders.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.invoice_number || "—"}</TableCell>
                <TableCell>{r.client_name || "—"}</TableCell>
                <TableCell className="text-muted-foreground">
                  {r.repeat_every_days
                    ? `Every ${r.repeat_every_days}d overdue`
                    : r.rule_offset_days === 0
                    ? "On due date"
                    : r.rule_offset_days < 0
                    ? `${Math.abs(r.rule_offset_days)}d before due`
                    : `${r.rule_offset_days}d after due`}
                </TableCell>
                <TableCell className="uppercase text-xs">{r.channel}</TableCell>
                <TableCell className="text-muted-foreground">{formatDate(r.scheduled_for)}</TableCell>
                <TableCell>
                  <Badge variant={r.status === "sent" ? "default" : r.status === "cancelled" ? "muted" : "outline"}>
                    {r.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
