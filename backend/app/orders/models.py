import uuid
from datetime import date as Date
from datetime import datetime, time

from sqlalchemy import DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.payments.models import Payment

# Thứ tự khai báo là thứ tự tiến trình; "da_huy" đứng ngoài tiến trình.
PROGRESS = ("cho_xac_nhan", "da_xac_nhan", "dang_chuan_bi", "dang_giao", "hoan_thanh")
PENDING = "cho_xac_nhan"
DONE = "hoan_thanh"
CANCELLED = "da_huy"


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (Index("ix_orders_delivery_date_status", "delivery_date", "status"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(12), unique=True)
    # Đường dẫn bí mật của đơn; lưu nguyên để email sau này còn gửi lại được.
    access_token: Mapped[str] = mapped_column(String(43), unique=True)
    request_id: Mapped[uuid.UUID] = mapped_column(unique=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(16))
    delivery_date: Mapped[Date]
    delivery_time: Mapped[time]
    recipient_name: Mapped[str] = mapped_column(String(120))
    recipient_phone: Mapped[str] = mapped_column(String(10))
    address: Mapped[str] = mapped_column(String(300))
    card_message: Mapped[str] = mapped_column(String(300))
    orderer_name: Mapped[str] = mapped_column(String(120))
    orderer_phone: Mapped[str] = mapped_column(String(10))
    orderer_email: Mapped[str] = mapped_column(String(320))
    note: Mapped[str] = mapped_column(String(500))
    pay_mode: Mapped[str] = mapped_column(String(8))
    items_total: Mapped[int]
    shipping_fee: Mapped[int]
    total: Mapped[int]
    deposit_amount: Mapped[int]
    placed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    payment_deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Lần khách sửa đơn gần nhất; null nếu chưa sửa.
    edited_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    lines: Mapped[list["OrderLine"]] = relationship(cascade="all, delete-orphan", order_by="OrderLine.id")
    history: Mapped[list["OrderStatusHistory"]] = relationship(
        cascade="all, delete-orphan", order_by="OrderStatusHistory.id"
    )
    payments: Mapped[list["Payment"]] = relationship(cascade="all, delete-orphan", order_by="Payment.id")


class OrderLine(Base):
    """Tên và giá chép lại lúc đặt, để đơn cũ không đổi theo sản phẩm."""

    __tablename__ = "order_lines"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="RESTRICT"), index=True)
    size_code: Mapped[str] = mapped_column(String(3))
    product_name: Mapped[str] = mapped_column(String(120))
    size_name: Mapped[str] = mapped_column(String(20))
    unit_price: Mapped[int]
    qty: Mapped[int]


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    old_status: Mapped[str | None] = mapped_column(String(16))
    new_status: Mapped[str] = mapped_column(String(16))
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    actor: Mapped[str] = mapped_column(String(8))  # khach | admin | he_thong
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
