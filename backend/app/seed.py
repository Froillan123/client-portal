from datetime import datetime, timedelta, timezone

from app.database import Base, SessionLocal, engine
from app.models import (
    Client,
    Invite,
    Invoice,
    InvoiceItem,
    Reminder,
    Subscription,
    User,
    Workspace,
    WorkspaceMember,
)
from app.security import generate_opaque_token, hash_password


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        existing = db.query(User).filter(User.email == "alex@northstar.studio").first()
        if existing:
            print("Seed data already present (alex@northstar.studio). Skipping.")
            return

        now = datetime.now(timezone.utc)
        user = User(
            email="alex@northstar.studio",
            password_hash=hash_password("demo1234"),
            name="Alex Mercer",
            email_verified=True,
        )
        db.add(user)
        db.flush()

        workspace = Workspace(
            name="Northstar Design Studio",
            owner_id=user.id,
            timezone="America/New_York",
            notify_invoice_paid=True,
            notify_reminder_sent=True,
            notify_weekly_digest=True,
        )
        db.add(workspace)
        db.flush()

        db.add(WorkspaceMember(workspace_id=workspace.id, user_id=user.id, role="owner"))
        db.add(
            Subscription(
                workspace_id=workspace.id,
                plan="starter",
                status="active",
                current_period_end=now + timedelta(days=30),
                provider="manual",
            )
        )

        # Pending invite example
        db.add(
            Invite(
                workspace_id=workspace.id,
                email="jordan@northstar.studio",
                role="admin",
                token=generate_opaque_token(),
                expires_at=now + timedelta(days=7),
            )
        )

        # 3 clients (within starter limit of 3, so user can immediately see usage 3/3 and test gating!)
        c1 = Client(
            workspace_id=workspace.id,
            name="Elena Vance",
            email="elena@meridianlabs.io",
            phone="+1-415-555-0142",
            company="Meridian Labs",
            status="active",
            notes="Retainer client for brand and product design.",
        )
        c2 = Client(
            workspace_id=workspace.id,
            name="Marcus Thorne",
            email="m.thorne@kestrelfreight.com",
            phone="+1-312-555-0198",
            company="Kestrel Freight",
            status="onboarding",
            notes="Waiting on W-9 and brand assets.",
        )
        c3 = Client(
            workspace_id=workspace.id,
            name="Sora Takahashi",
            email="sora@vergehardware.jp",
            phone="+1-206-555-0177",
            company="Verge Hardware",
            status="active",
            notes="Q4 industrial portal redesign.",
        )
        db.add_all([c1, c2, c3])
        db.flush()

        # 3 invoices across statuses
        inv1 = Invoice(
            workspace_id=workspace.id,
            client_id=c1.id,
            number="INV-1001",
            status="paid",
            currency="USD",
            issue_date=now - timedelta(days=20),
            due_date=now - timedelta(days=6),
            total_cents=320000,
        )
        inv2 = Invoice(
            workspace_id=workspace.id,
            client_id=c2.id,
            number="INV-1002",
            status="sent",
            currency="USD",
            issue_date=now - timedelta(days=4),
            due_date=now + timedelta(days=10),
            total_cents=185000,
        )
        inv3 = Invoice(
            workspace_id=workspace.id,
            client_id=c3.id,
            number="INV-1003",
            status="overdue",
            currency="USD",
            issue_date=now - timedelta(days=18),
            due_date=now - timedelta(days=3),
            total_cents=450000,
        )
        db.add_all([inv1, inv2, inv3])
        db.flush()

        db.add_all([
            InvoiceItem(invoice_id=inv1.id, description="Design System Audit", quantity=1, unit_price_cents=320000),
            InvoiceItem(invoice_id=inv2.id, description="Onboarding Portal Wireframes", quantity=1, unit_price_cents=125000),
            InvoiceItem(invoice_id=inv2.id, description="Component Tokens Setup", quantity=2, unit_price_cents=30000),
            InvoiceItem(invoice_id=inv3.id, description="Hardware Portal Frontend", quantity=3, unit_price_cents=150000),
        ])

        db.add_all([
            Reminder(
                workspace_id=workspace.id,
                invoice_id=inv2.id,
                rule_offset_days=-3,
                channel="email",
                status="pending",
                scheduled_for=inv2.due_date - timedelta(days=3),
            ),
            Reminder(
                workspace_id=workspace.id,
                invoice_id=inv2.id,
                rule_offset_days=0,
                channel="email",
                status="pending",
                scheduled_for=inv2.due_date,
            ),
            Reminder(
                workspace_id=workspace.id,
                invoice_id=inv3.id,
                rule_offset_days=3,
                repeat_every_days=3,
                channel="whatsapp",
                status="pending",
                scheduled_for=now - timedelta(hours=1),
            ),
        ])

        db.commit()
        print("Seeded demo workspace 'Northstar Design Studio' (login: alex@northstar.studio / demo1234)")


if __name__ == "__main__":
    seed()
