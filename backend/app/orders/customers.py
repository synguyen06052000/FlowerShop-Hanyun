"""Khách hàng của tiệm: các đơn gộp theo email người đặt."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import aggregate_order_by
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.auth.models import User
from app.core.db import get_db
from app.orders.models import CANCELLED, Order


class CustomerOut(BaseModel):
    email: str
    # Tên và số điện thoại lấy theo đơn đặt gần nhất.
    name: str
    phone: str
    is_member: bool
    order_count: int
    total_spent: int


router = APIRouter(prefix="/admin/customers", tags=["admin"], dependencies=[Depends(require_admin)])


def _latest(column):
    return func.array_agg(aggregate_order_by(column, Order.placed_at.desc(), Order.id.desc()))[1]


def list_customers(db: Session, q: str, limit: int, offset: int) -> list[CustomerOut]:
    email = func.lower(Order.orderer_email)
    query = (
        select(
            email.label("email"),
            _latest(Order.orderer_name).label("name"),
            _latest(Order.orderer_phone).label("phone"),
            func.count().label("order_count"),
            func.coalesce(func.sum(Order.total).filter(Order.status != CANCELLED), 0).label("total_spent"),
        )
        .group_by(email)
        .order_by(func.max(Order.placed_at).desc(), email)
    )
    text = q.strip()
    if text:
        matches = [column.icontains(text, autoescape=True) for column in (Order.orderer_name, Order.orderer_email)]
        digits = "".join(text.split())
        if digits.isdigit():
            matches.append(Order.orderer_phone.contains(digits))
        # Lọc theo khách, không theo đơn: khớp một đơn là giữ nguyên số liệu của cả khách.
        query = query.having(func.bool_or(or_(*matches)))
    rows = db.execute(query.limit(limit).offset(offset)).all()
    members = set(
        db.scalars(
            select(func.lower(User.email)).where(
                func.lower(User.email).in_([row.email for row in rows]), User.is_admin.is_(False)
            )
        )
    )
    return [CustomerOut(**row._mapping, is_member=row.email in members) for row in rows]


@router.get("", response_model=list[CustomerOut])
def read_customers(
    q: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0, le=10**9)] = 0,
    db: Session = Depends(get_db),
):
    return list_customers(db, q, limit, offset)
