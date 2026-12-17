import asyncio
from datetime import datetime, timedelta, timezone
import logging

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Client, Invoice, Reminder
from app.services.delivery import DeliveryPayload, delivery_service

logger = logging.getLogger("portal.worker")


def process_due_reminders(db: Session, now: datetime | None = None) -> int:
    """Pick due pending reminders, deliver via stub service, and mark sent.
    If repeat_every_days is set and invoice is still unpaid, schedule the next occurrence.
    """
    current_time = now or datetime.now(timezone.utc)
    due_reminders = (
        db.query(Reminder)
        .filter(Reminder.status == "pending", Reminder.scheduled_for <= current_time)
        .all()
    )
    processed = 0
    for reminder in due_reminders:
        invoice = db.get(Invoice, reminder.invoice_id)
        if not invoice or invoice.status == "paid":
            reminder.status = "cancelled"
            continue

        client = db.get(Client, invoice.client_id)
        if not client:
            reminder.status = "cancelled"
            continue

        payload = DeliveryPayload(
            channel=reminder.channel,
            recipient_name=client.name,
            recipient_email=client.email,
            recipient_phone=client.phone,
            invoice_number=invoice.number,
            amount_cents=invoice.total_cents,
            currency=invoice.currency,
            due_date_iso=invoice.due_date.isoformat(),
        )
        if delivery_service.send(payload):
            reminder.status = "sent"
            reminder.sent_at = current_time
            processed += 1

            # Mark overdue if past due date and still sent
            due_dt = invoice.due_date
            if due_dt.tzinfo is None:
                due_dt = due_dt.replace(tzinfo=timezone.utc)
            if invoice.status == "sent" and due_dt < current_time:
                invoice.status = "overdue"

            # Schedule next recurring reminder if configured
            if reminder.repeat_every_days and reminder.repeat_every_days > 0:
                next_reminder = Reminder(
                    workspace_id=reminder.workspace_id,
                    invoice_id=reminder.invoice_id,
                    rule_offset_days=reminder.rule_offset_days + reminder.repeat_every_days,
                    repeat_every_days=reminder.repeat_every_days,
                    channel=reminder.channel,
                    status="pending",
                    scheduled_for=current_time + timedelta(days=reminder.repeat_every_days),
                )
                db.add(next_reminder)

    db.commit()
    return processed


async def reminder_worker_loop(interval_seconds: int = 15, stop_event: asyncio.Event | None = None) -> None:
    while stop_event is None or not stop_event.is_set():
        try:
            with SessionLocal() as db:
                count = process_due_reminders(db)
                if count:
                    logger.info("Processed %d due reminder(s)", count)
        except Exception as exc:
            logger.exception("Reminder worker error: %s", exc)
        try:
            if stop_event:
                await asyncio.wait_for(stop_event.wait(), timeout=interval_seconds)
            else:
                await asyncio.sleep(interval_seconds)
        except asyncio.TimeoutError:
            continue
