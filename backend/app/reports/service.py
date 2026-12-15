from datetime import date, datetime, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.shop_time import SHOP_TZ, now_vn  # noqa: F401  (test tua đồng hồ qua tên này)
from app.orders.models import CANCELLED, Order
from app.payments.models import HOAN, THU, Payment


def local_day_bounds(start: date, end: date) -> tuple[datetime, datetime]:
    """Nửa mở [00:00 start, 00:00 sau end) theo giờ Việt Nam."""
    return (
        datetime.combine(start, datetime.min.time(), SHOP_TZ),
        datetime.combine(end + timedelta(days=1), datetime.min.time(), SHOP_TZ),
    )


def receivable(db: Session) -> tuple[int, int]:
    """(còn phải thu, cần hoàn) hiện tại; cùng công thức `payments.rules.summarize`."""
    net = (
        select(
            Payment.order_id.label("order_id"),
            func.sum(case((Payment.kind == THU, Payment.amount), (Payment.kind == HOAN, -Payment.amount), else_=0)).label("net"),
        )
        .group_by(Payment.order_id)
        .subquery()
    )
    paid = func.coalesce(net.c.net, 0)
    outstanding = func.coalesce(
        func.sum(case((Order.status != CANCELLED, func.greatest(Order.total - paid, 0)), else_=0)), 0
    )
    refund_due = func.coalesce(func.sum(case((Order.status == CANCELLED, func.greatest(paid, 0)), else_=0)), 0)
    row = db.execute(select(outstanding, refund_due).select_from(Order).outerjoin(net, net.c.order_id == Order.id)).one()
    return int(row[0]), int(row[1])
