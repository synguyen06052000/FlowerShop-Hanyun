"""Tìm kiếm và lọc theo trạng thái thanh toán cho danh sách đơn của admin."""

from typing import Literal

from sqlalchemy import Select, case, func, or_, select

from app.orders.models import Order
from app.payments.models import HOAN, THU, Payment

PaymentStatus = Literal["chua_thanh_toan", "da_dat_coc", "da_thanh_toan_du", "hoan_mot_phan", "hoan_toan_bo"]


def apply(query: Select, q: str, payment_status: str | None) -> Select:
    text = q.strip().lstrip("#")
    if text:
        matches = [
            column.icontains(text, autoescape=True)
            for column in (Order.code, Order.orderer_name, Order.orderer_email)
        ]
        digits = "".join(text.split())
        if digits.isdigit():
            matches.append(Order.orderer_phone.contains(digits))
        query = query.where(or_(*matches))
    if payment_status is not None:
        query = _by_payment_status(query, payment_status)
    return query


def _by_payment_status(query: Select, wanted: str) -> Select:
    # Cùng thứ tự xét như `payments.rules.summarize`; test đối chiếu hai nơi.
    totals = (
        select(
            Payment.order_id.label("order_id"),
            func.sum(case((Payment.kind == THU, Payment.amount), else_=0)).label("paid"),
            func.sum(case((Payment.kind == HOAN, Payment.amount), else_=0)).label("refunded"),
        )
        .group_by(Payment.order_id)
        .subquery()
    )
    paid = func.coalesce(totals.c.paid, 0)
    refunded = func.coalesce(totals.c.refunded, 0)
    net = paid - refunded
    status = case(
        ((refunded > 0) & (net <= 0), "hoan_toan_bo"),
        (refunded > 0, "hoan_mot_phan"),
        (paid == 0, "chua_thanh_toan"),
        (net >= Order.total, "da_thanh_toan_du"),
        (net >= Order.deposit_amount, "da_dat_coc"),
        else_="chua_thanh_toan",
    )
    return query.outerjoin(totals, totals.c.order_id == Order.id).where(status == wanted)
