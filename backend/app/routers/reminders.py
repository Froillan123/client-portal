from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import get_workspace_context
from app.models import Invoice, Reminder, Workspace, WorkspaceMember
from app.schemas import ReminderCreate, ReminderOut
from app.services.worker import process_due_reminders

router = APIRouter(prefix="/reminders", tags=["reminders"])


def _to_reminder_out(rem: Reminder) -> ReminderOut:
    return ReminderOut(
        id=rem.id,
        workspace_id=rem.workspace_id,
        invoice_id=rem.invoice_id,
        invoice_number=rem.invoice.number if rem.invoice else None,
        client_name=rem.invoice.client.name if rem.invoice and rem.invoice.client else None,
        rule_offset_days=rem.rule_offset_days,
        repeat_every_days=rem.repeat_every_days,
        channel=rem.channel,
        status=rem.status,
        scheduled_for=rem.scheduled_for,
        sent_at=rem.sent_at,
        created_at=rem.created_at,
    )


@router.get("", response_model=list[ReminderOut])
def list_reminders(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    reminders = (
        db.query(Reminder)
        .options(joinedload(Reminder.invoice).joinedload(Invoice.client))
        .filter(Reminder.workspace_id == workspace.id)
        .order_by(Reminder.scheduled_for.asc())
        .all()
    )
    return [_to_reminder_out(r) for r in reminders]


@router.post("", response_model=ReminderOut, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    invoice = (
        db.query(Invoice)
        .filter(Invoice.id == payload.invoice_id, Invoice.workspace_id == workspace.id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")

    scheduled_for = invoice.due_date + timedelta(days=payload.rule_offset_days)
    reminder = Reminder(
        workspace_id=workspace.id,
        invoice_id=invoice.id,
        rule_offset_days=payload.rule_offset_days,
        repeat_every_days=payload.repeat_every_days,
        channel=payload.channel,
        status="pending",
        scheduled_for=scheduled_for,
    )
    db.add(reminder)
    db.commit()
    reminder = (
        db.query(Reminder)
        .options(joinedload(Reminder.invoice).joinedload(Invoice.client))
        .filter(Reminder.id == reminder.id)
        .one()
    )
    return _to_reminder_out(reminder)


@router.post("/process-due")
def trigger_due_reminders(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    processed = process_due_reminders(db)
    return {"processed": processed}


@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    reminder_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    reminder = (
        db.query(Reminder)
        .filter(Reminder.id == reminder_id, Reminder.workspace_id == workspace.id)
        .first()
    )
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found")
    db.delete(reminder)
    db.commit()
