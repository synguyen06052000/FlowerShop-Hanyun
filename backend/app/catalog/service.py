from sqlalchemy import select
from sqlalchemy.orm import Session

from app.catalog.models import Category
from app.catalog.schemas import CategoryPatch
from app.catalog.slug import slugify, unique_slug


class NotFound(Exception):
    pass


class Conflict(Exception):
    pass


def list_categories(db: Session, include_hidden: bool = False) -> list[Category]:
    query = select(Category).order_by(Category.id)
    if not include_hidden:
        query = query.where(Category.is_hidden.is_(False))
    return list(db.scalars(query))


def get_category(db: Session, category_id: int) -> Category:
    category = db.get(Category, category_id)
    if category is None:
        raise NotFound("Không tìm thấy danh mục")
    return category


def _check_name_free(db: Session, name: str, own_id: int | None = None) -> None:
    # So bằng casefold ở Python: lower() của DB phụ thuộc locale với chữ có dấu.
    wanted = name.casefold()
    for category in list_categories(db, include_hidden=True):
        if category.id != own_id and category.name.casefold() == wanted:
            raise Conflict("Tên danh mục đã tồn tại")


def create_category(db: Session, name: str) -> Category:
    _check_name_free(db, name)
    category = Category(name=name, slug=unique_slug(db, Category, slugify(name)))
    db.add(category)
    db.commit()
    return category


def update_category(db: Session, category_id: int, data: CategoryPatch) -> Category:
    category = get_category(db, category_id)
    if data.name is not None:
        _check_name_free(db, data.name, own_id=category.id)
        category.name = data.name
    if data.is_hidden is not None:
        category.is_hidden = data.is_hidden
    db.commit()
    return category


def delete_category(db: Session, category_id: int) -> None:
    db.delete(get_category(db, category_id))
    db.commit()
