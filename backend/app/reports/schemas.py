from datetime import date

from pydantic import BaseModel, ConfigDict, Field


class _Out(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class ReceivableOut(_Out):
    outstanding: int
    refund_due: int


class SummaryRow(_Out):
    period: str
    orders_done: int
    revenue: int
    paid: int
    refunded: int


class SummaryTotals(_Out):
    orders_done: int
    revenue: int
    paid: int
    refunded: int
    net_cashflow: int


class SummaryOut(_Out):
    granularity: str
    from_: date = Field(alias="from")
    to: date
    rows: list[SummaryRow]
    totals: SummaryTotals
    receivable: ReceivableOut


class TopProductOut(_Out):
    product_id: int
    name: str
    qty: int
    share: float
    revenue: int


class TopProductsOut(_Out):
    from_: date = Field(alias="from")
    to: date
    total_qty: int
    items: list[TopProductOut]
