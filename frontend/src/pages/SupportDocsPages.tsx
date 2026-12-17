import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function SupportPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Support</h1>
        <p className="text-sm text-muted-foreground">Direct channels for workspace and billing assistance.</p>
      </div>
      <div className="border border-border p-5 space-y-3 text-sm">
        <p>Email: <span className="font-mono">support@ledgerly.local</span></p>
        <p className="text-muted-foreground">
          Include your workspace ID and invoice number when reporting reminder delivery issues.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">Back to Overview</Link>
        </Button>
      </div>
    </div>
  );
}

export function DocsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Documentation</h1>
        <p className="text-sm text-muted-foreground">Quick reference for reminders, plan limits, and webhooks.</p>
      </div>
      <div className="border border-border divide-y divide-border text-sm">
        <div className="p-4 space-y-1">
          <div className="font-medium">Automated Reminder Worker</div>
          <p className="text-muted-foreground">
            The FastAPI background loop polls pending reminders every 15 seconds and dispatches via the configured delivery adapter.
          </p>
        </div>
        <div className="p-4 space-y-1">
          <div className="font-medium">Plan Gating</div>
          <p className="text-muted-foreground">
            Starter workspaces are limited to 3 clients and 5 invoices per month. Exceeding limits returns HTTP 402.
          </p>
        </div>
        <div className="p-4 space-y-1">
          <div className="font-medium">SQLite to PostgreSQL</div>
          <p className="text-muted-foreground">
            Update DATABASE_URL and run alembic upgrade head to switch dialects without schema changes.
          </p>
        </div>
      </div>
    </div>
  );
}
