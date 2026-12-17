from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_workspace_context
from app.models import Client, Invoice, Reminder, Workspace, WorkspaceMember
from app.schemas import WorkspaceOut, WorkspaceUpdate

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.get("/current", response_model=WorkspaceOut)
def get_current_workspace(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
):
    workspace, _ = ctx
    return workspace


@router.patch("/current", response_model=WorkspaceOut)
def update_current_workspace(
    payload: WorkspaceUpdate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, member = ctx
    if member.role not in ("owner", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners or admins can update workspace")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(workspace, field, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(workspace)
    return workspace


@router.delete("/current", status_code=status.HTTP_204_NO_CONTENT)
def delete_current_workspace(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, member = ctx
    if member.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the workspace owner can delete it")
    db.delete(workspace)
    db.commit()


@router.get("/overview")
def get_overview(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    total_clients = db.query(func.count(Client.id)).filter(Client.workspace_id == workspace.id).scalar() or 0
    outstanding_cents = (
        db.query(func.coalesce(func.sum(Invoice.total_cents), 0))
        .filter(Invoice.workspace_id == workspace.id, Invoice.status.in_(["sent", "overdue"]))
        .scalar()
        or 0
    )
    paid_cents = (
        db.query(func.coalesce(func.sum(Invoice.total_cents), 0))
        .filter(Invoice.workspace_id == workspace.id, Invoice.status == "paid")
        .scalar()
        or 0
    )
    overdue_count = (
        db.query(func.count(Invoice.id))
        .filter(Invoice.workspace_id == workspace.id, Invoice.status == "overdue")
        .scalar()
        or 0
    )
    pending_reminders = (
        db.query(func.count(Reminder.id))
        .filter(Reminder.workspace_id == workspace.id, Reminder.status == "pending")
        .scalar()
        or 0
    )
    return {
        "total_clients": total_clients,
        "outstanding_cents": outstanding_cents,
        "paid_cents": paid_cents,
        "overdue_count": overdue_count,
        "pending_reminders": pending_reminders,
    }
