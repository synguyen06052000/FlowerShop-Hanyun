from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.auth.deps import optional_user
from app.auth.models import User
from app.core.db import get_db
from app.orders import service
from app.orders.schemas import OrderOut, PlaceOrderIn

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
