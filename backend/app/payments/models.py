import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base

THU = "thu"
HOAN = "hoan"


class Payment(Base):
    """Một lần thu hoặc hoàn tiền của đơn. Sổ chỉ thêm, không sửa hay xóa dòng."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    # Một mã cho mỗi lần ghi; gửi lại cùng mã thì không tạo dòng thứ hai.
    request_id: Mapped[uuid.UUID] = mapped_column(unique=True)
    kind: Mapped[str] = mapped_column(String(4))  # thu | hoan
    amount: Mapped[int]
    method: Mapped[str] = mapped_column(String(12))  # chuyen_khoan | tien_mat
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    note: Mapped[str] = mapped_column(String(300), default="")
