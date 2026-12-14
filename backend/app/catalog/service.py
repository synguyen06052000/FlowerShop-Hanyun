from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.catalog.models import SIZE_NAMES, Category, Product, ProductSize, product_categories
from app.catalog.schemas import AdminProductOut, CategoryPatch, ProductIn, ProductOut, SizeOut
from app.catalog.slug import slugify, unique_slug


class NotFound(Exception):
    pass


class Conflict(Exception):
    pass


class Invalid(Exception):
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
    category = get_category(db, category_id)
    used = db.scalar(
        select(product_categories.c.product_id)
        .where(product_categories.c.category_id == category.id)
        .limit(1)
    )
    if used is not None:
        raise Conflict("Danh mục còn sản phẩm, chỉ có thể ẩn")
    db.delete(category)
    db.commit()


_WITH_PARTS = (selectinload(Product.sizes), selectinload(Product.categories))


def size_list(product: Product) -> list[SizeOut]:
    by_code = {size.code: size for size in product.sizes}
    return [
        SizeOut(id=code, name=name, price=by_code[code].price, note=by_code[code].note)
        for code, name in SIZE_NAMES.items()
        if code in by_code
    ]


def admin_product(product: Product) -> AdminProductOut:
    return AdminProductOut(
        id=product.id,
        slug=product.slug,
        name=product.name,
        flowers=product.flowers,
        description=product.description,
        is_active=product.is_active,
        daily_limit=product.daily_limit,
        category_ids=sorted(category.id for category in product.categories),
        sizes=size_list(product),
        created_at=product.created_at,
    )


def list_products(db: Session, active_only: bool = False) -> list[Product]:
    query = (
        select(Product)
        .options(*_WITH_PARTS)
        .order_by(Product.created_at.desc(), Product.id.desc())
    )
    if active_only:
        query = query.where(Product.is_active.is_(True))
    return list(db.scalars(query))


def get_product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise NotFound("Không tìm thấy sản phẩm")
    return product


def _apply(db: Session, product: Product, data: ProductIn) -> None:
    wanted = set(data.category_ids)
    categories = list(db.scalars(select(Category).where(Category.id.in_(wanted))))
    if len(categories) != len(wanted):
        raise Invalid("Danh mục không tồn tại")
    product.categories = categories
    for field in ("name", "flowers", "description", "daily_limit", "is_active"):
        setattr(product, field, getattr(data, field))

    # Sửa tại chỗ dòng cùng mã: thay đối tượng mới sẽ INSERT trước DELETE và trùng khóa.
    existing = {size.code: size for size in product.sizes}
    sizes = []
    for item in data.sizes:
        size = existing.get(item.id) or ProductSize(code=item.id)
        size.price, size.note = item.price, item.note
        sizes.append(size)
    product.sizes = sizes


def create_product(db: Session, data: ProductIn) -> Product:
    product = Product(slug=unique_slug(db, Product, slugify(data.name)))
    with db.no_autoflush:
        _apply(db, product, data)
    db.add(product)
    db.commit()
    return product


def update_product(db: Session, product_id: int, data: ProductIn) -> Product:
    product = get_product(db, product_id)
    _apply(db, product, data)
    db.commit()
    return product


def public_product(product: Product) -> ProductOut:
    return ProductOut(
        id=product.id,
        slug=product.slug,
        name=product.name,
        categories=[c.slug for c in product.categories if not c.is_hidden],
        flowers=product.flowers,
        description=product.description,
        images=[],
        sizes=size_list(product),
        created_at=product.created_at,
        sold_count=0,  # plan đơn hàng sẽ tính
        daily_limit=product.daily_limit,
    )


def get_public_product(db: Session, slug: str) -> Product:
    # Slug chỉ gồm a-z, 0-9, "-": chuỗi khác chắc chắn không có (và NUL sẽ làm DB lỗi).
    product = None
    if "\x00" not in slug:
        product = db.scalar(
            select(Product).where(Product.slug == slug, Product.is_active.is_(True))
        )
    if product is None:
        raise NotFound("Không tìm thấy sản phẩm")
    return product
