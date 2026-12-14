from datetime import date as Date
from datetime import datetime

from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, String, Table, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base

# Mã và tên 3 kích thước cố định; thứ tự khai báo là thứ tự hiển thị.
SIZE_NAMES: dict[str, str] = {"nho": "Size Nhỏ", "vua": "Size Vừa", "lon": "Size Lớn"}


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    is_hidden: Mapped[bool] = mapped_column(default=False)


product_categories = Table(
    "product_categories",
    Base.metadata,
    Column("product_id", ForeignKey("products.id", ondelete="CASCADE"), primary_key=True),
    Column("category_id", ForeignKey("categories.id", ondelete="RESTRICT"), primary_key=True),
)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    flowers: Mapped[str] = mapped_column(String(500))
    description: Mapped[str] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(default=True)
    daily_limit: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    sizes: Mapped[list["ProductSize"]] = relationship(cascade="all, delete-orphan")
    categories: Mapped[list[Category]] = relationship(secondary=product_categories, order_by=Category.id)
    images: Mapped[list["ProductImage"]] = relationship(
        cascade="all, delete-orphan", order_by="(ProductImage.position, ProductImage.id)"
    )


class ProductSize(Base):
    __tablename__ = "product_sizes"
    __table_args__ = (
        CheckConstraint("code IN ('nho', 'vua', 'lon')", name="code"),
        CheckConstraint("price > 0", name="price"),
    )

    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    code: Mapped[str] = mapped_column(String(3), primary_key=True)
    price: Mapped[int]
    note: Mapped[str] = mapped_column(String(120))


class ProductImage(Base):
    __tablename__ = "product_images"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    filename: Mapped[str] = mapped_column(String(80), unique=True)
    position: Mapped[int]


class ProductDayLimit(Base):
    """Giới hạn số bó của một mẫu cho riêng một ngày."""

    __tablename__ = "product_day_limits"

    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    date: Mapped[Date] = mapped_column(primary_key=True)
    # "limit" là từ khóa SQL nên cột mang tên khác.
    limit: Mapped[int] = mapped_column("max_quantity")
