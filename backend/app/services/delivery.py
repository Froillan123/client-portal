from dataclasses import dataclass
import logging

logger = logging.getLogger("portal.delivery")


@dataclass
class DeliveryPayload:
    channel: str  # email | sms | whatsapp
    recipient_name: str
    recipient_email: str
    recipient_phone: str
    invoice_number: str
    amount_cents: int
    currency: str
    due_date_iso: str


class DeliveryService:
    """Stub delivery adapter so email, SMS, or WhatsApp providers can be swapped in."""

    def send(self, payload: DeliveryPayload) -> bool:
        if payload.channel == "email":
            logger.info(
                "[DELIVERY:EMAIL] To=%s <%s> Invoice=%s Amount=%s %d Due=%s",
                payload.recipient_name,
                payload.recipient_email,
                payload.invoice_number,
                payload.currency,
                payload.amount_cents,
                payload.due_date_iso,
            )
            return True
        if payload.channel == "sms":
            logger.info(
                "[DELIVERY:SMS] To=%s (%s) Invoice=%s Due=%s",
                payload.recipient_name,
                payload.recipient_phone or "no-phone",
                payload.invoice_number,
                payload.due_date_iso,
            )
            return True
        if payload.channel == "whatsapp":
            logger.info(
                "[DELIVERY:WHATSAPP] To=%s (%s) Invoice=%s Due=%s",
                payload.recipient_name,
                payload.recipient_phone or "no-phone",
                payload.invoice_number,
                payload.due_date_iso,
            )
            return True
        raise ValueError(f"Unsupported delivery channel: {payload.channel}")


delivery_service = DeliveryService()
