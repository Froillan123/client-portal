from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import check_invoice_limit, get_workspace_context
from app.models import Client, Invoice, InvoiceItem, Reminder, Workspace, WorkspaceMember
from app.schemas import InvoiceCreate, InvoiceItemOut, InvoiceOut, InvoiceUpdate

router = APIRouter(prefix="/invoices", tags=["invoices"])


def _to_invoice_out(inv: Invoice) -> InvoiceOut:
    return InvoiceOut(
        id=inv.id,
        workspace_id=inv.workspace_id,
        client_id=inv.client_id,
        client_name=inv.client.name if inv.client else None,
        number=inv.number,
        status=inv.status,
        currency=inv.currency,
        issue_date=inv.issue_date,
        due_date=inv.due_date,
        total_cents=inv.total_cents,
        created_at=inv.created_at,
        items=[InvoiceItemOut.model_validate(item) for item in inv.items],
    )


@router.get("", response_model=list[InvoiceOut])
def list_invoices(
    client_id: str | None = None,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    q = (
        db.query(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.client))
        .filter(Invoice.workspace_id == workspace.id)
    )
    if client_id:
        q = q.filter(Invoice.client_id == client_id)
    invoices = q.order_by(Invoice.created_at.desc()).all()
    return [_to_invoice_out(inv) for inv in invoices]


@router.post("", response_model=InvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceCreate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    check_invoice_limit(db, workspace.id)

    client = (
        db.query(Client)
        .filter(Client.id == payload.client_id, Client.workspace_id == workspace.id)
        .first()
    )
    if not client:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found in workspace")

    existing = (
        db.query(Invoice)
        .filter(Invoice.workspace_id == workspace.id, Invoice.number == payload.number.strip())
        .first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invoice number already exists")

    total_cents = sum(item.quantity * item.unit_price_cents for item in payload.items)
    invoice = Invoice(
        workspace_id=workspace.id,
        client_id=client.id,
        number=payload.number.strip(),
        status=payload.status,
        currency=payload.currency.upper(),
        issue_date=payload.issue_date,
        due_date=payload.due_date,
        total_cents=total_cents,
    )
    db.add(invoice)
    db.flush()

    for item in payload.items:
        db.add(
            InvoiceItem(
                invoice_id=invoice.id,
                description=item.description.strip(),
                quantity=item.quantity,
                unit_price_cents=item.unit_price_cents,
            )
        )

    for rule in payload.reminder_rules:
        scheduled_for = payload.due_date + timedelta(days=rule.rule_offset_days)
        db.add(
            Reminder(
                workspace_id=workspace.id,
                invoice_id=invoice.id,
                rule_offset_days=rule.rule_offset_days,
                repeat_every_days=rule.repeat_every_days,
                channel=rule.channel,
                status="pending",
                scheduled_for=scheduled_for,
            )
        )

    db.commit()
    db.refresh(invoice)
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.client))
        .filter(Invoice.id == invoice.id)
        .one()
    )
    return _to_invoice_out(invoice)


@router.get("/{invoice_id}", response_model=InvoiceOut)
def get_invoice(
    invoice_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.client))
        .filter(Invoice.id == invoice_id, Invoice.workspace_id == workspace.id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")
    return _to_invoice_out(invoice)


@router.patch("/{invoice_id}", response_model=InvoiceOut)
def update_invoice(
    invoice_id: str,
    payload: InvoiceUpdate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.client))
        .filter(Invoice.id == invoice_id, Invoice.workspace_id == workspace.id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")

    if payload.status is not None:
        invoice.status = payload.status
        if payload.status == "paid":
            db.query(Reminder).filter(
                Reminder.invoice_id == invoice.id, Reminder.status == "pending"
            ).update({"status": "cancelled"})

    if payload.due_date is not None:
        invoice.due_date = payload.due_date

    if payload.items is not None:
        db.query(InvoiceItem).filter(InvoiceItem.invoice_id == invoice.id).delete()
        invoice.total_cents = sum(i.quantity * i.unit_price_cents for i in payload.items)
        for item in payload.items:
            db.add(
                InvoiceItem(
                    invoice_id=invoice.id,
                    description=item.description.strip(),
                    quantity=item.quantity,
                    unit_price_cents=item.unit_price_cents,
                )
            )

    db.commit()
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.client))
        .filter(Invoice.id == invoice.id)
        .one()
    )
    return _to_invoice_out(invoice)


@router.delete("/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice(
    invoice_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    invoice = (
        db.query(Invoice)
        .filter(Invoice.id == invoice_id, Invoice.workspace_id == workspace.id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")
    db.delete(invoice)
    db.commit()
