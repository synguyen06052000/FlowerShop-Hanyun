from typing import NamedTuple


class Totals(NamedTuple):
    items_total: int
    shipping_fee: int
    total: int
    deposit_amount: int


def order_totals(line_totals: list[int], shipping_fee: int) -> Totals:
    """Cọc 30% tính trên tổng gồm phí giao, làm tròn đến đồng (giống giao diện)."""
    items_total = sum(line_totals)
    total = items_total + shipping_fee
    return Totals(items_total, shipping_fee, total, (total * 3 + 5) // 10)
