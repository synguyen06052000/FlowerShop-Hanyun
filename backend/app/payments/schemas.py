import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field


class PaymentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: uuid.UUID
    kind: Literal["thu", "hoan"]
    amount: Annotated[int, Field(ge=1, le=10**10)]
    method: Literal["chuyen_khoan", "tien_mat"]
    note: Annotated[str, Field(max_length=300)] = ""


class PaymentEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    kind: str
    amount: int
    method: str
    recorded_at: datetime
    actor_id: int | None
    note: str


class PaymentSummaryOut(BaseModel):
    total: int
    paid: int
    refunded: int
    outstanding: int
    refund_due: int
    status: str


class LedgerOut(BaseModel):
    summary: PaymentSummaryOut
    entries: list[PaymentEntryOut]
