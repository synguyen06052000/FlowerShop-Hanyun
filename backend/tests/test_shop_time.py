from datetime import datetime, time, timezone

import pytest

from app.core.shop_time import (
    SHOP_TZ,
    DailyHours,
    has_at_least_24h_before,
    is_within_hours,
    now_vn,
    payment_deadline,
)

H = DailyHours(time(7), time(21))


def vn(s):
    return datetime.fromisoformat(s).replace(tzinfo=SHOP_TZ)


def test_now_is_vietnam_time():
    assert now_vn().utcoffset().total_seconds() == 7 * 3600


def test_24h_inclusive():
    assert has_at_least_24h_before(vn("2026-02-11 10:00"), vn("2026-02-10 10:00"))
    assert not has_at_least_24h_before(vn("2026-02-11 09:59"), vn("2026-02-10 10:00"))


def test_window_uses_vietnam_time_for_utc_input():
    # 2026-02-10 00:30 UTC = 07:30 giờ Việt Nam
    assert is_within_hours(datetime(2026, 2, 10, 0, 30, tzinfo=timezone.utc), H)


@pytest.mark.parametrize("at,ok", [("07:00", True), ("21:00", True), ("21:01", False), ("06:59", False)])
def test_window_inclusive(at, ok):
    assert is_within_hours(vn(f"2026-02-10 {at}"), H) is ok


@pytest.mark.parametrize("placed,expected", [
    ("2026-02-09 23:00", "2026-02-10 09:00"),
    ("2026-02-10 10:00", "2026-02-10 12:00"),
    ("2026-02-10 20:30", "2026-02-11 08:30"),
    ("2026-02-10 05:00", "2026-02-10 09:00"),
    ("2026-02-10 21:00", "2026-02-11 09:00"),
    ("2026-02-10 19:00", "2026-02-10 21:00"),
])
def test_payment_deadline(placed, expected):
    assert payment_deadline(vn(placed), H) == vn(expected)


def test_payment_deadline_rejects_empty_working_day():
    with pytest.raises(ValueError):
        payment_deadline(vn("2026-02-10 10:00"), DailyHours(time(9), time(9)))
