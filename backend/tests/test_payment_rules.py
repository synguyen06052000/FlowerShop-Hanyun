import pytest

from app.payments.rules import summarize

TOTAL, DEPOSIT = 680_000, 204_000


def sm(*entries, cancelled=False):
    return summarize(total=TOTAL, deposit=DEPOSIT, cancelled=cancelled, entries=entries)


def test_empty_ledger_owes_everything():
    s = sm()
    assert (s.paid, s.refunded, s.outstanding, s.refund_due, s.status) == (0, 0, TOTAL, 0, "chua_thanh_toan")


def test_below_deposit_is_still_unpaid_but_counted():
    s = sm(("thu", 100_000))
    assert (s.paid, s.outstanding, s.status) == (100_000, 580_000, "chua_thanh_toan")


def test_deposit_then_full():
    assert sm(("thu", DEPOSIT)).status == "da_dat_coc"
    s = sm(("thu", DEPOSIT), ("thu", TOTAL - DEPOSIT))
    assert (s.outstanding, s.status) == (0, "da_thanh_toan_du")


def test_partial_refund():
    s = sm(("thu", TOTAL), ("hoan", 100_000))
    assert (s.refunded, s.outstanding, s.status) == (100_000, 100_000, "hoan_mot_phan")


def test_full_refund():
    s = sm(("thu", TOTAL), ("hoan", TOTAL))
    # Đơn còn sống mà đã hoàn hết thì khách lại nợ đủ; chỉ đơn hủy mới hết nợ.
    assert (s.outstanding, s.status) == (TOTAL, "hoan_toan_bo")


def test_cancelled_order_owes_a_refund_not_a_payment():
    s = sm(("thu", DEPOSIT), cancelled=True)
    assert (s.outstanding, s.refund_due) == (0, DEPOSIT)
    done = sm(("thu", DEPOSIT), ("hoan", DEPOSIT), cancelled=True)
    assert (done.refund_due, done.status) == (0, "hoan_toan_bo")


def test_live_order_has_no_refund_due():
    assert sm(("thu", DEPOSIT)).refund_due == 0


def test_cancelled_without_money_owes_nothing():
    s = sm(cancelled=True)
    assert (s.outstanding, s.refund_due, s.status) == (0, 0, "chua_thanh_toan")


def test_live_order_paid_over_its_total_owes_the_difference_back():
    # Giá đơn giảm sau khi khách đã trả đủ.
    s = summarize(total=500_000, deposit=150_000, cancelled=False, entries=[("thu", 680_000)])
    assert (s.outstanding, s.refund_due) == (0, 180_000)


def test_live_order_paid_exactly_owes_no_refund():
    s = summarize(total=500_000, deposit=150_000, cancelled=False, entries=[("thu", 500_000)])
    assert s.refund_due == 0
