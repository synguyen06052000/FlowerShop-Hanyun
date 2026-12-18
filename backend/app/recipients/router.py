from typing import Annotated

from fastapi import APIRouter, Depends, Path
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.auth.deps import current_user
from app.auth.models import User
from app.catalog.service import Conflict, NotFound
from app.core.db import get_db
from app.recipients.models import Recipient
from app.recipients.schemas import RecipientIn, RecipientOut

router = APIRouter(prefix="/me/recipients", tags=["recipients"])

MAX_RECIPIENTS = 20
RecipientId = Annotated[int, Path(ge=1, le=2**31 - 1)]


def _own(db: Session, user: User, recipient_id: int) -> Recipient:
    recipient = db.scalar(select(Recipient).where(Recipient.id == recipient_id, Recipient.user_id == user.id))
    if recipient is None:
        raise NotFound("Không tìm thấy người nhận")
    return recipient


@router.get("", response_model=list[RecipientOut])
def list_recipients(user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = select(Recipient).where(Recipient.user_id == user.id).order_by(Recipient.created_at.desc(), Recipient.id.desc())
    return list(db.scalars(query))


@router.post("", status_code=201, response_model=RecipientOut)
def add_recipient(data: RecipientIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    # Khóa dòng người dùng để hai yêu cầu cùng lúc không cùng thấy 19 mục.
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    count = db.scalar(select(func.count()).select_from(Recipient).where(Recipient.user_id == user.id))
    if count >= MAX_RECIPIENTS:
        raise Conflict(f"Sổ người nhận đã đủ {MAX_RECIPIENTS} mục")
    recipient = Recipient(user_id=user.id, **data.model_dump())
    db.add(recipient)
    db.commit()
    return recipient


@router.put("/{recipient_id}", response_model=RecipientOut)
def update_recipient(
    recipient_id: RecipientId,
    data: RecipientIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    recipient = _own(db, user, recipient_id)
    for field, value in data.model_dump().items():
        setattr(recipient, field, value)
    db.commit()
    return recipient


@router.delete("/{recipient_id}", status_code=204)
def delete_recipient(recipient_id: RecipientId, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _own(db, user, recipient_id)
    db.execute(delete(Recipient).where(Recipient.id == recipient_id))
    db.commit()
