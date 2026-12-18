from datetime import date as Date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.auth.models import User
from app.core.db import get_db
from app.orders import service
from app.orders.schemas import AdminOrderOut, ShippingFeeIn, Status, StatusIn
from app.orders.search import PaymentStatus

router = APIRouter(prefix="/admin/orders", tags=["admin"], dependencies=[Depends(require_admin)])

Id = Annotated[int, Path(ge=1, le=2**31 - 1)]


@router.get("", response_model=list[AdminOrderOut])
def list_orders(
    date: Date | None = None,
    status: Status | None = None,
    delivery_from: Date | None = None,
    delivery_to: Date | None = None,
    q: Annotated[str, Query(max_length=100)] = "",
    payment_status: PaymentStatus | None = None,
    orderer_email: Annotated[str, Query(max_length=320)] = "",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0, le=10**9)] = 0,
    db: Session = Depends(get_db),
):
    if date is not None and (delivery_from is not None or delivery_to is not None):
        raise HTTPException(422, "Chỉ dùng một trong hai: một ngày giao hoặc một khoảng ngày giao.")
    if delivery_from is not None and delivery_to is not None and delivery_from > delivery_to:
        raise HTTPException(422, "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.")
    orders = service.list_orders(db, date, status, limit, offset, delivery_from, delivery_to, q, payment_status, orderer_email)
    return [service.admin_order_out(db, order) for order in orders]


@router.get("/{order_id}", response_model=AdminOrderOut)
def read_order(order_id: Id, db: Session = Depends(get_db)):
    return service.admin_order_out(db, service.get_order(db, order_id))


@router.post("/{order_id}/status", response_model=AdminOrderOut)
def set_status(
    order_id: Id,
    data: StatusIn,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return service.admin_order_out(db, service.set_status(db, order_id, data.status, admin.id))


@router.post("/{order_id}/restore", response_model=AdminOrderOut)
def restore_order(
    order_id: Id,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return service.admin_order_out(db, service.restore_order(db, order_id, admin.id))


@router.put("/{order_id}/shipping-fee", response_model=AdminOrderOut)
def set_shipping_fee(order_id: Id, data: ShippingFeeIn, db: Session = Depends(get_db)):
    return service.admin_order_out(db, service.set_shipping_fee(db, order_id, data.shipping_fee))
