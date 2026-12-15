from datetime import date, timedelta

import pytest

from app.reports.periods import BadRange, period_key, period_keys, resolve_range

TODAY = date(2026, 12, 14)


def test_default_ranges():
    assert resolve_range("day", None, None, TODAY) == (date(2026, 12, 8), TODAY)
    assert resolve_range("month", None, None, TODAY) == (date(2026, 1, 1), TODAY)
    assert resolve_range("year", None, None, TODAY) == (date(2022, 1, 1), TODAY)


def test_explicit_range_is_kept():
    assert resolve_range("day", date(2026, 1, 1), date(2026, 1, 5), TODAY) == (date(2026, 1, 1), date(2026, 1, 5))


def test_start_only_runs_to_today():
    assert resolve_range("day", date(2026, 12, 1), None, TODAY) == (date(2026, 12, 1), TODAY)


def test_backwards_range_is_rejected():
    with pytest.raises(BadRange):
        resolve_range("day", date(2026, 12, 14), date(2026, 12, 13), TODAY)


def test_length_limits():
    start = date(2025, 1, 1)
    assert resolve_range("day", start, start + timedelta(days=365), TODAY)  # đúng 366 ngày
    with pytest.raises(BadRange):
        resolve_range("day", start, start + timedelta(days=366), TODAY)
    assert resolve_range("month", date(2022, 1, 1), date(2026, 12, 1), TODAY)  # đúng 60 tháng
    with pytest.raises(BadRange):
        resolve_range("month", date(2021, 12, 1), date(2026, 12, 1), TODAY)
    assert resolve_range("year", date(2007, 1, 1), date(2026, 12, 1), TODAY)  # đúng 20 năm
    with pytest.raises(BadRange):
        resolve_range("year", date(2006, 12, 31), date(2026, 12, 1), TODAY)


def test_period_keys():
    assert period_keys("month", date(2026, 11, 20), date(2027, 1, 3)) == ["2026-11", "2026-12", "2027-01"]
    assert period_keys("day", date(2026, 12, 14), date(2026, 12, 14)) == ["2026-12-14"]
    assert period_keys("day", date(2026, 2, 27), date(2026, 3, 1)) == ["2026-02-27", "2026-02-28", "2026-03-01"]
    assert period_keys("year", date(2025, 6, 1), date(2026, 2, 1)) == ["2025", "2026"]


def test_period_key():
    d = date(2026, 3, 9)
    assert (period_key("day", d), period_key("month", d), period_key("year", d)) == ("2026-03-09", "2026-03", "2026")


def test_years_outside_supported_window_are_rejected():
    with pytest.raises(BadRange):
        resolve_range("day", date(9999, 12, 1), date(9999, 12, 31), TODAY)
    with pytest.raises(BadRange):
        resolve_range("day", date(1, 1, 1), date(1, 1, 5), TODAY)
