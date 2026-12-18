from collections.abc import Iterable
from dataclasses import dataclass

from app.payments.models import HOAN, THU


@dataclass(frozen=True)
class PaymentSummary:
    total: int
    paid: int
    refunded: int
    outstanding: int
    refund_due: int
    status: str


def summarize(*, total: int, deposit: int, cancelled: bool, entries: Iterable[tuple[str, int]]) -> PaymentSummary:
    """Mọi con số của đơn đều tính từ sổ; không có số nào được lưu riêng."""
    paid = refunded = 0
    for kind, amount in entries:
        if kind == THU:
            paid += amount
        elif kind == HOAN:
            refunded += amount
    net = paid - refunded
    if refunded > 0 and net <= 0:
        status = "hoan_toan_bo"
    elif refunded > 0:
        status = "hoan_mot_phan"
    elif paid == 0:
        status = "chua_thanh_toan"
    elif net >= total:
        status = "da_thanh_toan_du"
    elif net >= deposit:
        status = "da_dat_coc"
    else:
        status = "chua_thanh_toan"
    return PaymentSummary(
        total=total,
        paid=paid,
        refunded=refunded,
        outstanding=0 if cancelled else max(total - net, 0),
        # Đơn còn sống mà đã trả quá tổng (giá giảm sau khi sửa) cũng cần hoàn phần dư.
        refund_due=max(net, 0) if cancelled else max(net - total, 0),
        status=status,
    )
