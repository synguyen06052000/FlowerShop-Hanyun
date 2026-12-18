"""Số chỗ của một ngày giao. Mọi thao tác đổi số chỗ phải gọi lock_day trước khi đếm."""

from datetime import date as Date
from datetime import datetime, timedelta

from sqlalchemy import ColumnElement, and_, func, or_, select
from sqlalchemy.orm import Session

from app.orders.models import CANCELLED, PENDING, Order, OrderLine
from app.shop.models import DayOverride
from app.shop.service import get_settings_row

_LOCK_GROUP = 4701  # nhóm advisory lock dành cho ngày giao


def lock_day(db: Session, d: Date) -> None:
    """Giữ đến hết transaction."""
    db.execute(select(func.pg_advisory_xact_lock(_LOCK_GROUP, d.toordinal())))


def _holding(now: datetime) -> ColumnElement[bool]:
    """Đơn chưa hủy, và không phải đơn chờ xác nhận đã quá hạn (dù bộ quét chưa ghi)."""
    return and_(
        Order.status != CANCELLED,
        or_(Order.status != PENDING, Order.payment_deadline > now),
    )


def active_orders(d: Date, now: datetime, exclude_order_id: int | None = None) -> ColumnElement[bool]:
    """`exclude_order_id`: bỏ một đơn khỏi phép đếm, dùng khi chính đơn đó đang được sửa."""
    condition = and_(Order.delivery_date == d, _holding(now))
    return condition if exclude_order_id is None else and_(condition, Order.id != exclude_order_id)


def order_count(db: Session, d: Date, now: datetime, exclude_order_id: int | None = None) -> int:
    return db.scalar(select(func.count()).select_from(Order).where(active_orders(d, now, exclude_order_id)))


def ordered_qty(db: Session, d: Date, now: datetime, exclude_order_id: int | None = None) -> dict[int, int]:
    query = (
        select(OrderLine.product_id, func.sum(OrderLine.qty))
        .join(Order, Order.id == OrderLine.order_id)
        .where(active_orders(d, now, exclude_order_id))
        .group_by(OrderLine.product_id)
    )
    return {product_id: qty for product_id, qty in db.execute(query)}


def full_dates(db: Session, start: Date, end: Date, now: datetime) -> list[Date]:
    default = get_settings_row(db).default_order_limit
    overrides = dict(db.execute(
        select(DayOverride.date, DayOverride.order_limit).where(
            DayOverride.date.between(start, end), DayOverride.order_limit.is_not(None)
        )
    ).all())
    counts = dict(db.execute(
        select(Order.delivery_date, func.count())
        .where(Order.delivery_date.between(start, end), _holding(now))
        .group_by(Order.delivery_date)
    ).all())
    days = (start + timedelta(days=i) for i in range((end - start).days + 1))
    return [d for d in days if counts.get(d, 0) >= overrides.get(d, default)]
