export interface User {
  id: string;
  email: string;
  name: string;
  email_verified: boolean;
  created_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  timezone: string;
  notify_invoice_paid: boolean;
  notify_reminder_sent: boolean;
  notify_weekly_digest: boolean;
  created_at: string;
}

export interface OverviewStats {
  total_clients: number;
  outstanding_cents: number;
  paid_cents: number;
  overdue_count: number;
  pending_reminders: number;
}

export interface Client {
  id: string;
  workspace_id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  status: "onboarding" | "active" | "archived";
  notes: string;
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price_cents: number;
}

export interface Invoice {
  id: string;
  workspace_id: string;
  client_id: string;
  client_name: string | null;
  number: string;
  status: "draft" | "sent" | "paid" | "overdue";
  currency: string;
  issue_date: string;
  due_date: string;
  total_cents: number;
  created_at: string;
  items: InvoiceItem[];
}

export interface Reminder {
  id: string;
  workspace_id: string;
  invoice_id: string;
  invoice_number: string | null;
  client_name: string | null;
  rule_offset_days: number;
  repeat_every_days: number | null;
  channel: "email" | "sms" | "whatsapp";
  status: "pending" | "sent" | "cancelled";
  scheduled_for: string;
  sent_at: string | null;
  created_at: string;
}

export interface Member {
  id: string;
  workspace_id: string;
  user_id: string;
  role: "owner" | "admin" | "member";
  name: string;
  email: string;
  created_at: string;
}

export interface Invite {
  id: string;
  workspace_id: string;
  email: string;
  role: "admin" | "member";
  token: string;
  expires_at: string;
  accepted_at: string | null;
}

export interface Subscription {
  id: string;
  workspace_id: string;
  plan: "starter" | "pro" | "agency";
  status: string;
  current_period_end: string;
  provider: string;
  client_count: number;
  client_limit: number | null;
  monthly_invoice_count: number;
  monthly_invoice_limit: number | null;
}

export interface BillingReceipt {
  id: string;
  date: string;
  plan: string;
  amount_cents: number;
  currency: string;
  status: string;
  provider: string;
}
