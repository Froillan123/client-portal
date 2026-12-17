from datetime import datetime, timezone
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Client, Invoice, Subscription, User, Workspace, WorkspaceMember
from app.security import decode_token

bearer_scheme = HTTPBearer(auto_error=False)

PLAN_LIMITS: dict[str, dict[str, int | None]] = {
    "starter": {"clients": 3, "monthly_invoices": 5},
    "pro": {"clients": 50, "monthly_invoices": 200},
    "agency": {"clients": None, "monthly_invoices": None},
}


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token")
    try:
        payload = decode_token(credentials.credentials, expected_type="access")
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def get_workspace_context(
    x_workspace_id: str | None = Header(default=None, alias="X-Workspace-Id"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> tuple[Workspace, WorkspaceMember]:
    query = db.query(WorkspaceMember).filter(WorkspaceMember.user_id == current_user.id)
    if x_workspace_id:
        query = query.filter(WorkspaceMember.workspace_id == x_workspace_id)
    membership = query.order_by(WorkspaceMember.created_at.asc()).first()
    if not membership:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Workspace access denied")

    workspace = db.get(Workspace, membership.workspace_id)
    if not workspace:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found")
    return workspace, membership


def get_workspace_plan(db: Session, workspace_id: str) -> str:
    sub = db.query(Subscription).filter(Subscription.workspace_id == workspace_id).first()
    return sub.plan if sub else "starter"


def check_client_limit(db: Session, workspace_id: str) -> None:
    plan = get_workspace_plan(db, workspace_id)
    limit = PLAN_LIMITS.get(plan, PLAN_LIMITS["starter"])["clients"]
    if limit is None:
        return
    count = db.query(func.count(Client.id)).filter(Client.workspace_id == workspace_id).scalar() or 0
    if count >= limit:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Plan limit reached: {plan} tier allows up to {limit} clients. Upgrade your plan to add more.",
        )


def check_invoice_limit(db: Session, workspace_id: str) -> None:
    plan = get_workspace_plan(db, workspace_id)
    limit = PLAN_LIMITS.get(plan, PLAN_LIMITS["starter"])["monthly_invoices"]
    if limit is None:
        return
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    count = (
        db.query(func.count(Invoice.id))
        .filter(Invoice.workspace_id == workspace_id, Invoice.created_at >= month_start)
        .scalar()
        or 0
    )
    if count >= limit:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Plan limit reached: {plan} tier allows up to {limit} invoices per month. Upgrade your plan to create more.",
        )
