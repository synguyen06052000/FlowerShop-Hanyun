from datetime import date, datetime, timedelta

from sqlalchemy import DateTime, case, cast, func, select
from sqlalchemy.orm import Session

from app.core.shop_time import SHOP_TZ, now_vn  # noqa: F401  (test tua đồng hồ qua tên này)
from app.orders.models import CANCELLED, DONE, Order, OrderLine
from app.payments.models import HOAN, THU, Payment
from app.reports.periods import Granularity, period_key, period_keys
from app.reports.schemas import ReceivableOut, SummaryOut, SummaryRow, SummaryTotals, TopProductOut, TopProductsOut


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


def revenue_by_period(db: Session, granularity: Granularity, start: date, end: date) -> dict[str, tuple[int, int]]:
    """Kỳ -> (số đơn hoàn thành, doanh thu), theo ngày giao."""
    bucket = func.date_trunc(granularity, cast(Order.delivery_date, DateTime))
    rows = db.execute(
        select(bucket, func.count(), func.coalesce(func.sum(Order.total), 0))
        .where(Order.status == DONE, Order.delivery_date >= start, Order.delivery_date <= end)
        .group_by(bucket)
    )
    return {period_key(granularity, day.date()): (int(count), int(total)) for day, count, total in rows}


def cashflow_by_period(db: Session, granularity: Granularity, start: date, end: date) -> dict[str, tuple[int, int]]:
    """Kỳ -> (đã thu, đã hoàn), theo ngày giờ Việt Nam của `recorded_at`."""
    low, high = local_day_bounds(start, end)
    bucket = func.date_trunc(granularity, func.timezone(SHOP_TZ.key, Payment.recorded_at))
    rows = db.execute(
        select(
            bucket,
            func.coalesce(func.sum(case((Payment.kind == THU, Payment.amount), else_=0)), 0),
            func.coalesce(func.sum(case((Payment.kind == HOAN, Payment.amount), else_=0)), 0),
        )
        .where(Payment.recorded_at >= low, Payment.recorded_at < high)
        .group_by(bucket)
    )
    return {period_key(granularity, day.date()): (int(paid), int(refunded)) for day, paid, refunded in rows}


def summary(db: Session, granularity: Granularity, start: date, end: date) -> SummaryOut:
    revenue = revenue_by_period(db, granularity, start, end)
    cashflow = cashflow_by_period(db, granularity, start, end)
    rows = [
        SummaryRow(
            period=key,
            orders_done=revenue.get(key, (0, 0))[0],
            revenue=revenue.get(key, (0, 0))[1],
            paid=cashflow.get(key, (0, 0))[0],
            refunded=cashflow.get(key, (0, 0))[1],
        )
        for key in period_keys(granularity, start, end)
    ]
    paid = sum(row.paid for row in rows)
    refunded = sum(row.refunded for row in rows)
    outstanding, refund_due = receivable(db)
    return SummaryOut(
        granularity=granularity,
        from_=start,
        to=end,
        rows=rows,
        totals=SummaryTotals(
            orders_done=sum(row.orders_done for row in rows),
            revenue=sum(row.revenue for row in rows),
            paid=paid,
            refunded=refunded,
            net_cashflow=paid - refunded,
        ),
        receivable=ReceivableOut(outstanding=outstanding, refund_due=refund_due),
    )


def top_products(db: Session, start: date, end: date, limit: int) -> TopProductsOut:
    """Bán chạy theo số lượng trong đơn chưa hủy, theo ngày giao."""
    in_range = (Order.status != CANCELLED, Order.delivery_date >= start, Order.delivery_date <= end)
    qty = func.sum(OrderLine.qty)
    ranked = db.execute(
        select(OrderLine.product_id, qty, func.sum(OrderLine.unit_price * OrderLine.qty))
        .join(Order, Order.id == OrderLine.order_id)
        .where(*in_range)
        .group_by(OrderLine.product_id)
        .order_by(qty.desc(), OrderLine.product_id)
        .limit(limit)
    ).all()
    total_qty = int(
        db.scalar(select(func.coalesce(func.sum(OrderLine.qty), 0)).join(Order, Order.id == OrderLine.order_id).where(*in_range))
        or 0
    )
    ids = [row[0] for row in ranked]
    latest = select(func.max(OrderLine.id)).where(OrderLine.product_id.in_(ids)).group_by(OrderLine.product_id)
    names = dict(db.execute(select(OrderLine.product_id, OrderLine.product_name).where(OrderLine.id.in_(latest))).all())
    return TopProductsOut(
        from_=start,
        to=end,
        total_qty=total_qty,
        items=[
            TopProductOut(
                product_id=product_id,
                name=names[product_id],
                qty=int(count),
                share=round(int(count) / total_qty, 4),
                revenue=int(revenue),
            )
            for product_id, count, revenue in ranked
        ],
    )
