import uuid
from datetime import date as Date
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

from app.auth.schemas import Email
from app.auth.security import normalize_phone
from app.catalog.schemas import DbId, SizeCode, text
from app.payments.schemas import PaymentSummaryOut
from app.shop.schemas import BankOut, Hour, ShippingFee


def _strip_spaces(value: object) -> object:
    return "".join(value.split()) if isinstance(value, str) else value


Phone = Annotated[str, BeforeValidator(_strip_spaces), AfterValidator(normalize_phone)]
PayMode = Literal["deposit", "full"]
Status = Literal[
    "cho_xac_nhan", "da_xac_nhan", "dang_chuan_bi", "dang_giao", "hoan_thanh", "da_huy"
]


class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ItemIn(_Body):
    product_id: DbId
    size: SizeCode
    qty: Annotated[int, Field(ge=1, le=99)]


class DeliveryIn(_Body):
    date: Date
    time: Hour
    name: text(1, 120)
    phone: Phone
    address: text(1, 300)
    card: text(0, 300) = ""


class OrdererIn(_Body):
    name: text(1, 120)
    phone: Phone
    email: Email
    note: text(0, 500) = ""


class PlaceOrderIn(_Body):
    # Giao diện sinh một lần cho mỗi lần đặt; gửi lại cùng mã thì không tạo đơn mới.
    request_id: uuid.UUID
    items: Annotated[list[ItemIn], Field(min_length=1, max_length=50)]
    delivery: DeliveryIn
    orderer: OrdererIn
    pay_mode: PayMode
    expected_total: Annotated[int, Field(ge=0, le=10**12)]


class DeliveryOut(BaseModel):
    date: Date
    time: Hour
    name: str
    phone: str
    address: str
    card: str


class OrdererOut(BaseModel):
    name: str
    phone: str
    email: str
    note: str


class LineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_name: str
    size_name: str
    unit_price: int
    qty: int


class TotalsOut(BaseModel):
    items_total: int
    shipping_fee: int
    total: int
    deposit_amount: int


class EditOrderIn(_Body):
    """Thay toàn bộ nội dung đơn; người đặt và hình thức thanh toán không đổi được."""

    items: Annotated[list[ItemIn], Field(min_length=1, max_length=50)]
    delivery: DeliveryIn
    note: text(0, 500) = ""
    expected_total: Annotated[int, Field(ge=0, le=10**12)]


class LookupIn(_Body):
    code: text(1, 20)
    contact: text(1, 320)


class TimelineEntry(BaseModel):
    status: str
    at: datetime


class OrderOut(BaseModel):
    code: str
    token: str
    status: str
    placed_at: datetime
    payment_deadline: datetime
    edited_at: datetime | None
    delivery: DeliveryOut
    orderer: OrdererOut
    lines: list[LineOut]
    totals: TotalsOut
    pay_mode: str
    pay_now: int
    bank: BankOut
    can_cancel: bool
    timeline: list[TimelineEntry]
    payment: PaymentSummaryOut


class StatusIn(_Body):
    status: Status


class ShippingFeeIn(_Body):
    shipping_fee: ShippingFee


class HistoryOut(BaseModel):
    old_status: str | None
    new_status: str
    changed_at: datetime
    actor: str
    actor_id: int | None


class AdminOrderOut(OrderOut):
    id: int
    user_id: int | None
    history: list[HistoryOut]
