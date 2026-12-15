from dataclasses import asdict

from app.orders.models import CANCELLED, Order
from app.payments.rules import PaymentSummary, summarize
from app.payments.schemas import PaymentSummaryOut


def summary_of(order: Order) -> PaymentSummary:
    return summarize(
        total=order.total,
        deposit=order.deposit_amount,
        cancelled=order.status == CANCELLED,
        entries=[(p.kind, p.amount) for p in order.payments],
    )


def summary_out(order: Order) -> PaymentSummaryOut:
    return PaymentSummaryOut(**asdict(summary_of(order)))
