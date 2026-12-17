import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

const TIMEZONES = ["UTC", "America/New_York", "America/Chicago", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Tokyo"];

export function SettingsPage() {
  const { user, workspace, logout, refreshContext } = useAuth();
  const navigate = useNavigate();

  const [profileName, setProfileName] = useState(user?.name || "");
  const [wsName, setWsName] = useState(workspace?.name || "");
  const [timezone, setTimezone] = useState(workspace?.timezone || "UTC");
  const [notifyPaid, setNotifyPaid] = useState(workspace?.notify_invoice_paid ?? true);
  const [notifyReminder, setNotifyReminder] = useState(workspace?.notify_reminder_sent ?? true);
  const [notifyDigest, setNotifyDigest] = useState(workspace?.notify_weekly_digest ?? false);
  const [savedMsg, setSavedMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (user) setProfileName(user.name);
    if (workspace) {
      setWsName(workspace.name);
      setTimezone(workspace.timezone);
      setNotifyPaid(workspace.notify_invoice_paid);
      setNotifyReminder(workspace.notify_reminder_sent);
      setNotifyDigest(workspace.notify_weekly_digest);
    }
  }, [user, workspace]);

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    await Promise.all([
      apiFetch("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name: profileName }),
      }),
      apiFetch("/workspaces/current", {
        method: "PATCH",
        body: JSON.stringify({
          name: wsName,
          timezone,
          notify_invoice_paid: notifyPaid,
          notify_reminder_sent: notifyReminder,
          notify_weekly_digest: notifyDigest,
        }),
      }),
    ]);
    await refreshContext();
    setSavedMsg("Settings saved.");
    setTimeout(() => setSavedMsg(""), 2500);
  };

  const deleteWorkspace = async () => {
    await apiFetch("/workspaces/current", { method: "DELETE" });
    logout();
    navigate("/login");
  };

  return (
    <div className="space-y-8 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Profile, workspace preferences, and notifications.</p>
        </div>
        {savedMsg && <span className="text-xs text-muted-foreground">{savedMsg}</span>}
      </div>

      <form onSubmit={saveAll} className="space-y-6">
        <div className="border border-border p-5 space-y-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Profile</div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Full Name</label>
            <Input required value={profileName} onChange={(e) => setProfileName(e.target.value)} />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{user?.email}</span>
            <Badge variant={user?.email_verified ? "default" : "outline"}>
              {user?.email_verified ? "Verified" : "Unverified"}
            </Badge>
          </div>
        </div>

        <div className="border border-border p-5 space-y-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Workspace</div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Workspace Name</label>
            <Input required value={wsName} onChange={(e) => setWsName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Timezone</label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="border border-border p-5 space-y-3">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notification Preferences</div>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={notifyPaid} onChange={(e) => setNotifyPaid(e.target.checked)} />
            Notify when an invoice is marked paid
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={notifyReminder} onChange={(e) => setNotifyReminder(e.target.checked)} />
            Notify when automated reminders are dispatched
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={notifyDigest} onChange={(e) => setNotifyDigest(e.target.checked)} />
            Send weekly overdue summary digest
          </label>
        </div>

        <div className="flex justify-end">
          <Button type="submit">Save settings</Button>
        </div>
      </form>

      <div className="border border-destructive p-5 space-y-3">
        <div className="text-xs font-medium uppercase tracking-wider text-destructive">Danger Zone</div>
        <p className="text-sm text-muted-foreground">
          Deleting this workspace permanently removes all clients, invoices, and scheduled reminders.
        </p>
        {!confirmDelete ? (
          <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
            Delete workspace
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="destructive" size="sm" onClick={deleteWorkspace}>
              Confirm permanent deletion
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
