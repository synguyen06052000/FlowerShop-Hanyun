from datetime import date as Date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.catalog.images import MAX_BYTES, MAX_PER_PRODUCT, LocalImageStorage, detect_image_type
from app.catalog.models import (
    SIZE_NAMES,
    Category,
    Product,
    ProductDayLimit,
    ProductImage,
    ProductSize,
    product_categories,
)
from app.catalog.schemas import (
    AdminProductOut,
    CategoryPatch,
    ImageOut,
    ProductIn,
    ProductOut,
    SizeOut,
)
from app.catalog.slug import slugify, unique_slug
from app.core.shop_time import now_vn


class NotFound(Exception):
    pass


class Conflict(Exception):
    pass


class Invalid(Exception):
    pass


class TooLarge(Exception):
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


def _create_with_slug(db: Session, build):
    """Yêu cầu khác có thể lấy mất slug giữa lúc kiểm tra và lúc chèn: dựng lại rồi thử tiếp."""
    for _ in range(3):
        obj = build()
        db.add(obj)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
        else:
            return obj
    raise Conflict("Không lưu được, vui lòng thử lại")


def create_category(db: Session, name: str) -> Category:
    def build() -> Category:
        _check_name_free(db, name)
        return Category(name=name, slug=unique_slug(db, Category, slugify(name)))

    return _create_with_slug(db, build)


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


_WITH_PARTS = (
    selectinload(Product.sizes),
    selectinload(Product.categories),
    selectinload(Product.images),
)


def image_out(image: ProductImage, storage: LocalImageStorage) -> ImageOut:
    return ImageOut(id=image.id, url=storage.url(image.filename))


def size_list(product: Product) -> list[SizeOut]:
    by_code = {size.code: size for size in product.sizes}
    return [
        SizeOut(id=code, name=name, price=by_code[code].price, note=by_code[code].note)
        for code, name in SIZE_NAMES.items()
        if code in by_code
    ]


def admin_product(product: Product, storage: LocalImageStorage) -> AdminProductOut:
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
        images=[image_out(image, storage) for image in product.images],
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
    def build() -> Product:
        product = Product(slug=unique_slug(db, Product, slugify(data.name)))
        with db.no_autoflush:
            _apply(db, product, data)
        return product

    return _create_with_slug(db, build)


def update_product(db: Session, product_id: int, data: ProductIn) -> Product:
    product = get_product(db, product_id)
    _apply(db, product, data)
    db.commit()
    return product


def public_product(product: Product, storage: LocalImageStorage) -> ProductOut:
    return ProductOut(
        id=product.id,
        slug=product.slug,
        name=product.name,
        categories=[c.slug for c in product.categories if not c.is_hidden],
        flowers=product.flowers,
        description=product.description,
        images=[storage.url(image.filename) for image in product.images],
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


def add_image(db: Session, product_id: int, data: bytes, storage: LocalImageStorage) -> ProductImage:
    if len(data) > MAX_BYTES:
        raise TooLarge("Ảnh tối đa 5 MB")
    ext = detect_image_type(data)
    if ext is None:
        raise Invalid("Chỉ nhận ảnh JPG, PNG hoặc WebP")
    # Khóa dòng sản phẩm đến khi commit, để hai lần tải cùng lúc không cùng đếm ra còn chỗ.
    product = db.get(Product, product_id, with_for_update=True)
    if product is None:
        raise NotFound("Không tìm thấy sản phẩm")
    if len(product.images) >= MAX_PER_PRODUCT:
        raise Conflict("Mỗi mẫu tối đa 8 ảnh")
    position = max((image.position for image in product.images), default=0) + 1
    image = ProductImage(filename=storage.save(data, ext), position=position)
    try:
        product.images.append(image)
        db.commit()
    except Exception:
        storage.delete(image.filename)
        raise
    return image


def delete_image(db: Session, product_id: int, image_id: int, storage: LocalImageStorage) -> None:
    image = db.get(ProductImage, image_id)
    if image is None or image.product_id != product_id:
        raise NotFound("Không tìm thấy ảnh")
    filename = image.filename
    db.delete(image)
    db.commit()
    # Xóa file sau khi DB đã chắc chắn: thà thừa file còn hơn thiếu ảnh.
    storage.delete(filename)


def reorder_images(db: Session, product_id: int, image_ids: list[int]) -> list[ProductImage]:
    product = get_product(db, product_id)
    by_id = {image.id: image for image in product.images}
    if len(image_ids) != len(by_id) or set(image_ids) != set(by_id):
        raise Invalid("Danh sách ảnh không khớp với ảnh của sản phẩm")
    for position, image_id in enumerate(image_ids, 1):
        by_id[image_id].position = position
    db.commit()
    return [by_id[image_id] for image_id in image_ids]


def product_limits(db: Session, d: Date) -> dict[int, int]:
    """Số bó tối đa trong ngày d của từng mẫu đang bán (cộng mọi kích thước)."""
    query = (
        select(Product.id, Product.daily_limit, ProductDayLimit.limit)
        .outerjoin(
            ProductDayLimit,
            (ProductDayLimit.product_id == Product.id) & (ProductDayLimit.date == d),
        )
        .where(Product.is_active.is_(True))
    )
    return {
        product_id: override if override is not None else default
        for product_id, default, override in db.execute(query)
    }


def list_day_limits(db: Session, product_id: int) -> list[ProductDayLimit]:
    get_product(db, product_id)
    return list(db.scalars(
        select(ProductDayLimit)
        .where(ProductDayLimit.product_id == product_id, ProductDayLimit.date >= now_vn().date())
        .order_by(ProductDayLimit.date)
    ))


def set_day_limit(db: Session, product_id: int, d: Date, limit: int) -> ProductDayLimit:
    get_product(db, product_id)
    # Một câu lệnh duy nhất, để hai yêu cầu cùng ngày không cùng chèn.
    db.execute(
        insert(ProductDayLimit.__table__)
        .values(product_id=product_id, date=d, max_quantity=limit)
        .on_conflict_do_update(index_elements=["product_id", "date"], set_={"max_quantity": limit})
    )
    db.commit()
    return ProductDayLimit(product_id=product_id, date=d, limit=limit)


def delete_day_limit(db: Session, product_id: int, d: Date) -> None:
    get_product(db, product_id)
    row = db.get(ProductDayLimit, (product_id, d))
    if row is not None:
        db.delete(row)
        db.commit()
