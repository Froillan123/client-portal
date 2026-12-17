from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import PLAN_LIMITS, get_workspace_context
from app.models import Client, Invoice, Subscription, Workspace, WorkspaceMember
from app.schemas import ChangePlanRequest, SubscriptionOut

router = APIRouter(prefix="/billing", tags=["billing"])

PLAN_PRICES_CENTS = {
    "starter": 0,
    "pro": 2900,
    "agency": 7900,
}


def _ensure_subscription(db: Session, workspace_id: str) -> Subscription:
    sub = db.query(Subscription).filter(Subscription.workspace_id == workspace_id).first()
    if not sub:
        sub = Subscription(
            workspace_id=workspace_id,
            plan="starter",
            status="active",
            current_period_end=datetime.now(timezone.utc) + timedelta(days=30),
            provider="manual",
        )
        db.add(sub)
        db.commit()
        db.refresh(sub)
    return sub


def _build_subscription_out(db: Session, sub: Subscription) -> SubscriptionOut:
    client_count = db.query(func.count(Client.id)).filter(Client.workspace_id == sub.workspace_id).scalar() or 0
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    monthly_invoice_count = (
        db.query(func.count(Invoice.id))
        .filter(Invoice.workspace_id == sub.workspace_id, Invoice.created_at >= month_start)
        .scalar()
        or 0
    )
    limits = PLAN_LIMITS.get(sub.plan, PLAN_LIMITS["starter"])
    return SubscriptionOut(
        id=sub.id,
        workspace_id=sub.workspace_id,
        plan=sub.plan,
        status=sub.status,
        current_period_end=sub.current_period_end,
        provider=sub.provider,
        client_count=client_count,
        client_limit=limits["clients"],
        monthly_invoice_count=monthly_invoice_count,
        monthly_invoice_limit=limits["monthly_invoices"],
    )


@router.get("/subscription", response_model=SubscriptionOut)
def get_subscription(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    sub = _ensure_subscription(db, workspace.id)
    return _build_subscription_out(db, sub)


@router.post("/change-plan", response_model=SubscriptionOut)
def change_plan(
    payload: ChangePlanRequest,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, member = ctx
    if member.role not in ("owner", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners or admins can change plans")

    sub = _ensure_subscription(db, workspace.id)
    sub.plan = payload.plan
    sub.provider = payload.provider
    sub.status = "active"
    sub.current_period_end = datetime.now(timezone.utc) + timedelta(days=30)
    db.commit()
    db.refresh(sub)
    return _build_subscription_out(db, sub)


@router.get("/receipts")
def list_receipts(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    sub = _ensure_subscription(db, workspace.id)
    amount = PLAN_PRICES_CENTS.get(sub.plan, 0)
    period_start = sub.current_period_end - timedelta(days=30)
    return [
        {
            "id": f"rcpt_{sub.id[:8]}",
            "date": period_start.isoformat(),
            "plan": sub.plan,
            "amount_cents": amount,
            "currency": "USD",
            "status": "paid",
            "provider": sub.provider,
        }
    ]


@router.post("/webhook/{provider}")
async def billing_webhook(provider: str, request: Request):
    """Stub webhook receiver for Stripe or LemonSqueezy subscription events."""
    if provider not in ("stripe", "lemonsqueezy"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported billing provider")
    body = await request.json()
    return {"received": True, "provider": provider, "event_type": body.get("type", "unknown")}
