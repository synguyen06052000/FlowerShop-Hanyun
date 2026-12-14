from typing import Annotated

from fastapi import APIRouter, Depends, Path
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth.deps import current_user
from app.auth.models import User
from app.catalog.models import Product
from app.catalog.service import NotFound
from app.core.db import get_db
from app.favorites.models import Favorite

router = APIRouter(prefix="/favorites", tags=["favorites"])

MAX_ID = 2_147_483_647
ProductId = Annotated[int, Path(ge=1, le=MAX_ID)]


class MergeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Giao diện đang lưu id dạng chuỗi và còn mã cũ kiểu chữ, nên nhận cả hai.
    product_ids: Annotated[list[int | str], Field(max_length=500)]


class FavoritesOut(BaseModel):
    product_ids: list[int]


def _parse_id(value: int | str) -> int | None:
    if isinstance(value, str):
        if not (value.isascii() and value.isdigit() and len(value) <= 10):
            return None
        value = int(value)
    return value if 1 <= value <= MAX_ID else None


def _active_ids(db: Session, wanted: list[int]) -> set[int]:
    return set(db.scalars(
        select(Product.id).where(Product.id.in_(wanted), Product.is_active.is_(True))
    ))


def _add(db: Session, user_id: int, product_ids: list[int]) -> None:
    # Từng dòng một để giữ thứ tự; do_nothing để hai yêu cầu cùng lúc không lỗi.
    for product_id in product_ids:
        db.execute(
            insert(Favorite)
            .values(user_id=user_id, product_id=product_id)
            .on_conflict_do_nothing()
        )
    db.commit()


def _favorites(db: Session, user_id: int) -> FavoritesOut:
    query = (
        select(Favorite.product_id)
        .join(Product, Product.id == Favorite.product_id)
        .where(Favorite.user_id == user_id, Product.is_active.is_(True))
        .order_by(Favorite.created_at, Favorite.product_id)
    )
    return FavoritesOut(product_ids=list(db.scalars(query)))


@router.get("", response_model=FavoritesOut)
def list_favorites(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return _favorites(db, user.id)


@router.put("/{product_id}", status_code=204)
def add_favorite(
    product_id: ProductId, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    if not _active_ids(db, [product_id]):
        raise NotFound("Không tìm thấy sản phẩm")
    _add(db, user.id, [product_id])


@router.delete("/{product_id}", status_code=204)
def remove_favorite(
    product_id: ProductId, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    db.execute(
        delete(Favorite).where(Favorite.user_id == user.id, Favorite.product_id == product_id)
    )
    db.commit()


@router.post("/merge", response_model=FavoritesOut)
def merge_favorites(data: MergeIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    wanted = [i for i in dict.fromkeys(map(_parse_id, data.product_ids)) if i is not None]
    active = _active_ids(db, wanted)
    _add(db, user.id, [i for i in wanted if i in active])
    return _favorites(db, user.id)
