from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


# --- Auth ---
class SignupRequest(BaseModel):
    email: str
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)
    workspace_name: str | None = None


class LoginRequest(BaseModel):
    email: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=6)


class VerifyEmailRequest(BaseModel):
    token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    email_verified: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    user: UserOut
    tokens: TokenResponse
    workspace_id: str
    verification_token: str | None = None


# --- Workspaces & Settings ---
class WorkspaceOut(BaseModel):
    id: str
    name: str
    owner_id: str
    timezone: str
    notify_invoice_paid: bool
    notify_reminder_sent: bool
    notify_weekly_digest: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class WorkspaceUpdate(BaseModel):
    name: str | None = None
    timezone: str | None = None
    notify_invoice_paid: bool | None = None
    notify_reminder_sent: bool | None = None
    notify_weekly_digest: bool | None = None


class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1)


# --- Clients ---
ClientStatus = Literal["onboarding", "active", "archived"]


class ClientCreate(BaseModel):
    name: str = Field(min_length=1)
    email: str
    phone: str = ""
    company: str = ""
    status: ClientStatus = "onboarding"
    notes: str = ""


class ClientUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    company: str | None = None
    status: ClientStatus | None = None
    notes: str | None = None


class ClientOut(BaseModel):
    id: str
    workspace_id: str
    name: str
    email: str
    phone: str
    company: str
    status: str
    notes: str
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Invoices ---
InvoiceStatus = Literal["draft", "sent", "paid", "overdue"]


class InvoiceItemIn(BaseModel):
    description: str = Field(min_length=1)
    quantity: int = Field(ge=1)
    unit_price_cents: int = Field(ge=0)


class InvoiceItemOut(BaseModel):
    id: str
    invoice_id: str
    description: str
    quantity: int
    unit_price_cents: int

    model_config = {"from_attributes": True}


class ReminderRuleIn(BaseModel):
    rule_offset_days: int
    repeat_every_days: int | None = None
    channel: Literal["email", "sms", "whatsapp"] = "email"


class InvoiceCreate(BaseModel):
    client_id: str
    number: str = Field(min_length=1)
    status: InvoiceStatus = "draft"
    currency: str = "USD"
    issue_date: datetime
    due_date: datetime
    items: list[InvoiceItemIn] = Field(min_length=1)
    reminder_rules: list[ReminderRuleIn] = []


class InvoiceUpdate(BaseModel):
    status: InvoiceStatus | None = None
    due_date: datetime | None = None
    items: list[InvoiceItemIn] | None = None


class InvoiceOut(BaseModel):
    id: str
    workspace_id: str
    client_id: str
    client_name: str | None = None
    number: str
    status: str
    currency: str
    issue_date: datetime
    due_date: datetime
    total_cents: int
    created_at: datetime
    items: list[InvoiceItemOut] = []

    model_config = {"from_attributes": True}


# --- Reminders ---
ReminderChannel = Literal["email", "sms", "whatsapp"]
ReminderStatus = Literal["pending", "sent", "cancelled"]


class ReminderCreate(BaseModel):
    invoice_id: str
    rule_offset_days: int = 0
    repeat_every_days: int | None = None
    channel: ReminderChannel = "email"


class ReminderOut(BaseModel):
    id: str
    workspace_id: str
    invoice_id: str
    invoice_number: str | None = None
    client_name: str | None = None
    rule_offset_days: int
    repeat_every_days: int | None
    channel: str
    status: str
    scheduled_for: datetime
    sent_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Team ---
TeamRole = Literal["owner", "admin", "member"]


class MemberOut(BaseModel):
    id: str
    workspace_id: str
    user_id: str
    role: str
    name: str
    email: str
    created_at: datetime


class InviteCreate(BaseModel):
    email: str
    role: Literal["admin", "member"] = "member"


class InviteOut(BaseModel):
    id: str
    workspace_id: str
    email: str
    role: str
    token: str
    expires_at: datetime
    accepted_at: datetime | None

    model_config = {"from_attributes": True}


class AcceptInviteRequest(BaseModel):
    token: str


# --- Billing ---
PlanTier = Literal["starter", "pro", "agency"]


class SubscriptionOut(BaseModel):
    id: str
    workspace_id: str
    plan: str
    status: str
    current_period_end: datetime
    provider: str
    client_count: int
    client_limit: int | None
    monthly_invoice_count: int
    monthly_invoice_limit: int | None


class ChangePlanRequest(BaseModel):
    plan: PlanTier
    provider: Literal["manual", "stripe", "lemonsqueezy"] = "manual"
