import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, Trash2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Invite, Member } from "@/types";

export function TeamPage() {
  const [searchParams] = useSearchParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [loading, setLoading] = useState(true);

  const loadTeam = async () => {
    setLoading(true);
    try {
      const [m, inv] = await Promise.all([
        apiFetch<Member[]>("/team/members"),
        apiFetch<Invite[]>("/team/invites"),
      ]);
      setMembers(m);
      setInvites(inv);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeam();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch<Invite>("/team/invites", {
        method: "POST",
        body: JSON.stringify({ email, role }),
      });
      setEmail("");
      await loadTeam();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Failed to send invite");
    }
  };

  const revokeInvite = async (id: string) => {
    await apiFetch(`/team/invites/${id}`, { method: "DELETE" });
    await loadTeam();
  };

  const removeMember = async (id: string) => {
    await apiFetch(`/team/members/${id}`, { method: "DELETE" });
    await loadTeam();
  };

  const copyToken = (inv: Invite) => {
    navigator.clipboard?.writeText(inv.token);
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(""), 2000);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Team</h1>
        <p className="text-sm text-muted-foreground">Manage workspace members, roles, and pending email invites.</p>
      </div>

      <form
        onSubmit={handleInvite}
        className={`border p-4 space-y-4 ${searchParams.get("invite") ? "border-foreground" : "border-border"}`}
      >
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Invite Member</div>
        {error && <div className="border border-destructive px-3 py-2 text-xs text-destructive">{error}</div>}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Input
            className="md:col-span-2"
            type="email"
            required
            placeholder="teammate@studio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Select value={role} onValueChange={(v) => setRole(v as "admin" | "member")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="member">Member</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit">
            <UserPlus className="h-4 w-4" /> Send invite
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider">Members</h2>
        {loading ? (
          <div className="text-sm text-muted-foreground">Loading members...</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell className="text-muted-foreground">{m.email}</TableCell>
                  <TableCell>
                    <Badge variant={m.role === "owner" ? "default" : "outline"}>{m.role}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(m.created_at)}</TableCell>
                  <TableCell className="text-right">
                    {m.role !== "owner" && (
                      <Button size="sm" variant="ghost" onClick={() => removeMember(m.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider">Pending Invites</h2>
        {invites.length === 0 ? (
          <div className="border border-border p-6 text-center text-sm text-muted-foreground">
            No pending invitations.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Token</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invites.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{inv.role}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {inv.token.slice(0, 12)}...
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(inv.expires_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => copyToken(inv)}>
                        <Copy className="h-3.5 w-3.5" /> {copiedId === inv.id ? "Copied" : "Copy"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => revokeInvite(inv.id)}>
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
    </div>
  );
}
