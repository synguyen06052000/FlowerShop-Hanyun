from typing import Annotated

from fastapi import APIRouter, Depends, Path, Response
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.auth.models import User
from app.core.db import get_db
from app.payments import service
from app.payments.schemas import LedgerOut, PaymentIn

router = APIRouter(prefix="/admin/orders", tags=["admin"], dependencies=[Depends(require_admin)])

Id = Annotated[int, Path(ge=1, le=2**31 - 1)]


@router.get("/{order_id}/payments", response_model=LedgerOut)
def read_ledger(order_id: Id, db: Session = Depends(get_db)):
    return service.ledger(db, order_id)


@router.post("/{order_id}/payments", status_code=201, response_model=LedgerOut)
def record_payment(
    order_id: Id,
    data: PaymentIn,
    response: Response,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    result, created = service.record_payment(db, order_id, data, admin.id)
    if not created:
        response.status_code = 200
    return result
