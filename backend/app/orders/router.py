from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.auth.deps import current_user, optional_user
from app.auth.models import User
from app.core.db import get_db
from app.orders import service
from app.orders.schemas import EditOrderIn, LookupIn, OrderOut, PlaceOrderIn

router = APIRouter(tags=["orders"])


@router.post("/orders", status_code=201, response_model=OrderOut)
def place_order(
    data: PlaceOrderIn,
    response: Response,
    user: User | None = Depends(optional_user),
    db: Session = Depends(get_db),
):
    order, created = service.place_order(db, data, user)
    if not created:
        response.status_code = 200
    return service.order_out(db, order)


@router.get("/orders/by-token/{token}", response_model=OrderOut)
def read_by_token(token: str, db: Session = Depends(get_db)):
    return service.order_out(db, service.get_by_token(db, token))


@router.put("/orders/by-token/{token}", response_model=OrderOut)
def edit_order(token: str, data: EditOrderIn, db: Session = Depends(get_db)):
    return service.order_out(db, service.edit_order(db, token, data))


@router.post("/orders/by-token/{token}/cancel", response_model=OrderOut)
def cancel_order(
    token: str,
    user: User | None = Depends(optional_user),
    db: Session = Depends(get_db),
):
    return service.order_out(db, service.cancel_by_customer(db, token, user))


@router.post("/orders/lookup", response_model=OrderOut)
def lookup_order(data: LookupIn, db: Session = Depends(get_db)):
    return service.order_out(db, service.lookup(db, data.code, data.contact))


@router.post("/me/orders/claim", response_model=OrderOut)
def claim_order(data: LookupIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return service.order_out(db, service.claim_order(db, user, data.code, data.contact))


@router.get("/me/orders", response_model=list[OrderOut])
def my_orders(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [service.order_out(db, order) for order in service.user_orders(db, user)]
