import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { formatCents, formatDate } from "@/lib/utils";
import type { Client, Invoice } from "@/types";

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [client, setClient] = useState<Client | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([
      apiFetch<Client>(`/clients/${id}`),
      apiFetch<Invoice[]>(`/invoices?client_id=${id}`),
    ])
      .then(([c, inv]) => {
        setClient(c);
        setInvoices(inv);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    const updated = await apiFetch<Client>(`/clients/${client.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: client.name,
        email: client.email,
        phone: client.phone,
        company: client.company,
        status: client.status,
        notes: client.notes,
      }),
    });
    setClient(updated);
    setSaved("Saved changes.");
    setTimeout(() => setSaved(""), 2500);
  };

  const handleDelete = async () => {
    if (!client) return;
    await apiFetch(`/clients/${client.id}`, { method: "DELETE" });
    navigate("/clients");
  };

  if (loading) return <div className="text-sm text-muted-foreground">Loading client...</div>;
  if (!client) return <div className="text-sm text-muted-foreground">Client not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon">
            <Link to="/clients">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{client.name}</h1>
            <p className="text-sm text-muted-foreground">{client.company || client.email}</p>
          </div>
        </div>
        <Button variant="destructive" size="sm" onClick={handleDelete}>
          <Trash2 className="h-4 w-4" /> Delete client
        </Button>
      </div>

      <form onSubmit={handleSave} className="border border-border p-4 md:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider">Contact &amp; Onboarding</h2>
          {saved && <span className="text-xs text-muted-foreground">{saved}</span>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Name</label>
            <Input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Email</label>
            <Input value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Company</label>
            <Input value={client.company} onChange={(e) => setClient({ ...client, company: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Phone</label>
            <Input value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</label>
            <Select
              value={client.status}
              onValueChange={(v) => setClient({ ...client, status: v as Client["status"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="onboarding">Onboarding</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Onboarding Notes</label>
          <textarea
            rows={3}
            value={client.notes}
            onChange={(e) => setClient({ ...client, notes: e.target.value })}
            className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="sm">Save changes</Button>
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider">Client Invoices</h2>
        {invoices.length === 0 ? (
          <div className="border border-border p-6 text-center text-sm text-muted-foreground">
            No invoices for this client yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.number}</TableCell>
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
    </div>
  );
}
