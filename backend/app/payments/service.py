from dataclasses import asdict

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.catalog.service import Conflict
from app.core.shop_time import SHOP_TZ
from app.orders import service as orders
from app.orders.models import CANCELLED, PENDING, Order
from app.payments.models import HOAN, THU, Payment
from app.payments.rules import PaymentSummary, summarize
from app.payments.schemas import LedgerOut, PaymentEntryOut, PaymentIn, PaymentSummaryOut

REUSED = "Mã yêu cầu này đã dùng cho đơn khác."


def summary_of(order: Order) -> PaymentSummary:
    return summarize(
        total=order.total,
        deposit=order.deposit_amount,
        cancelled=order.status == CANCELLED,
        entries=[(p.kind, p.amount) for p in order.payments],
    )


def summary_out(order: Order) -> PaymentSummaryOut:
    return PaymentSummaryOut(**asdict(summary_of(order)))


def _ledger(order: Order) -> LedgerOut:
    entries = [
        PaymentEntryOut.model_validate(p).model_copy(update={"recorded_at": p.recorded_at.astimezone(SHOP_TZ)})
        for p in order.payments
    ]
    return LedgerOut(summary=summary_out(order), entries=entries)


def ledger(db: Session, order_id: int) -> LedgerOut:
    return _ledger(orders.get_order(db, order_id))


def _net(order: Order) -> int:
    return sum(p.amount if p.kind == THU else -p.amount for p in order.payments)


def _existing(db: Session, order_id: int, data: PaymentIn) -> LedgerOut | None:
    found = db.scalar(select(Payment).where(Payment.request_id == data.request_id))
    if found is None:
        return None
    if found.order_id != order_id:
        raise Conflict(REUSED)
    return ledger(db, order_id)


def record_payment(db: Session, order_id: int, data: PaymentIn, actor_id: int | None) -> tuple[LedgerOut, bool]:
    """Ghi một lần thu/hoàn. Trả (sổ, đã tạo dòng mới); gửi lại cùng request_id thì trả sổ cũ."""
    order = orders.get_order(db, order_id)
    if (again := _existing(db, order_id, data)) is not None:
        return again, False
    order = orders.lock_order(db, order)
    now = orders.now_vn()
    orders.expire_if_due(db, order, now)  # tiền về muộn vẫn ghi được, đơn giữ là đã hủy

    # Đọc lại sau khi giữ khóa: một request khác có thể vừa ghi cùng request_id.
    if (again := _existing(db, order_id, data)) is not None:
        return again, False
    net = _net(order)
    if data.kind == THU and data.amount > order.total - net:
        raise Conflict(f"Số tiền thu vượt phần còn phải thu ({max(order.total - net, 0)}đ).")
    if data.kind == HOAN and data.amount > net:
        raise Conflict(f"Số tiền hoàn vượt số tiền đã thu ({max(net, 0)}đ).")

    order.payments.append(Payment(
        request_id=data.request_id, kind=data.kind, amount=data.amount, method=data.method,
        recorded_at=now, actor_id=actor_id, note=data.note,
    ))
    if data.kind == THU and order.status == PENDING:
        pay_now = order.total if order.pay_mode == "full" else order.deposit_amount
        if net + data.amount >= pay_now:
            orders.record_status(order, "da_xac_nhan", now, "admin", actor_id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if (again := _existing(db, order_id, data)) is not None:
            return again, False
        raise
    return _ledger(order), True
