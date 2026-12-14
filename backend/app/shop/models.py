from datetime import date as Date
from datetime import time

from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class ShopSettings(Base):
    """Cấu hình chung của shop, chỉ có một dòng id = 1."""

    __tablename__ = "shop_settings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    delivery_open: Mapped[time]
    delivery_close: Mapped[time]
    working_open: Mapped[time]
    working_close: Mapped[time]
    default_order_limit: Mapped[int]


class DayOverride(Base):
    """Ghi đè cho một ngày; None nghĩa là dùng mặc định."""

    __tablename__ = "day_overrides"

    date: Mapped[Date] = mapped_column(primary_key=True)
    delivery_open: Mapped[time | None]
    delivery_close: Mapped[time | None]
    order_limit: Mapped[int | None]
