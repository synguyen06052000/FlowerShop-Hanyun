from datetime import date, datetime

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


class DeliveryToday(_Out):
    total: int
    done: int


class OpenByStatus(_Out):
    cho_xac_nhan: int
    da_xac_nhan: int
    dang_chuan_bi: int
    dang_giao: int


class Last7Days(_Out):
    hoan_thanh: int
    da_huy: int


class RevenueNow(_Out):
    today: int
    yesterday: int
    month: int


class CashflowMonth(_Out):
    paid: int
    refunded: int
    refund_count: int


class DayRevenue(_Out):
    date: date
    revenue: int


class ExpiringOrder(_Out):
    id: int
    code: str
    orderer_name: str
    amount_due: int
    payment_deadline: datetime
    seconds_left: int


class DashboardOut(_Out):
    as_of: datetime
    delivery_today: DeliveryToday
    open_by_status: OpenByStatus
    last_7_days: Last7Days
    revenue: RevenueNow
    cashflow_month: CashflowMonth
    receivable: ReceivableOut
    revenue_7_days: list[DayRevenue]
    expiring: list[ExpiringOrder]
    top_products_month: list[TopProductOut]
